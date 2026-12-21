const MIN_ZOOM = 1;
const MAX_ZOOM = 20;
const CLUSTER_DISTANCE = 30;
const CLUSTER_RADIUS_PX = 15;
const CLUSTER_GAP_PX = 4;
const SINGLE_RADIUS_PX = 6;
const SINGLE_GAP_PX = 2;
const CLUSTER_EDGE_PAD_PX = 3;
const FAN_RADIUS_PX = 14;
const FAN_GAP_PX = 4;
const FAN_EDGE_PAD_PX = 4;
const ZOOM_STEP = 1.6;
const KEYBOARD_PAN = 70;
const SVG_NS = 'http://www.w3.org/2000/svg';

interface MapMarker {
  el: HTMLButtonElement;
  id: string;
  xPct: number;
  yPct: number;
  name: string;
  short: string;
  url: string;
  place: string;
  approximate: boolean;
  country: string;
  region: string;
}

interface ViewState {
  k: number;
  tx: number;
  ty: number;
}

interface HoverGuard {
  x: number;
  y: number;
  radius: number;
}

interface Obstacle {
  x: number;
  y: number;
  r: number;
}

interface PlacedCluster {
  group: MapMarker[];
  groupIndex: number;
  anchorXPct: number;
  anchorYPct: number;
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
}

interface FanPosition {
  marker: MapMarker;
  x: number;
  y: number;
}

interface ClusterZoomPlan {
  targetK: number;
  centerX: number;
  centerY: number;
  willSplit: boolean;
}

interface CurrentCluster {
  el: HTMLButtonElement;
  ids: string[];
  group: MapMarker[];
}

type Gesture =
  | {type: 'pan'; startX: number; startY: number; tx: number; ty: number}
  | {
      type: 'pinch';
      startDistance: number;
      startK: number;
      planeX: number;
      planeY: number;
    };

interface PointerPosition {
  x: number;
  y: number;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

const closestFromEvent = (event: Event, selector: string): Element | null =>
  event.target instanceof Element ? event.target.closest(selector) : null;

const initOscMap = (root: HTMLElement): void => {
  if (root.dataset.oscMapReady === 'true') return;

  const canvas = root.querySelector<HTMLDivElement>('[data-osc-map-canvas]');
  const land = root.querySelector<SVGSVGElement>('[data-osc-map-land]');
  const plane = root.querySelector<HTMLDivElement>('[data-osc-map-plane]');
  const markersLayer = root.querySelector<HTMLDivElement>('[data-osc-map-markers]');
  const clustersLayer = root.querySelector<HTMLDivElement>('[data-osc-map-clusters]');
  const controls = root.querySelector<HTMLDivElement>('[data-osc-map-controls]');
  const zoomInButton = root.querySelector<HTMLButtonElement>('[data-osc-map-zoom-in]');
  const zoomOutButton = root.querySelector<HTMLButtonElement>('[data-osc-map-zoom-out]');
  const resetButton = root.querySelector<HTMLButtonElement>('[data-osc-map-reset]');
  const hint = root.querySelector<HTMLParagraphElement>('[data-osc-map-hint]');
  const card = root.querySelector<HTMLDivElement>('[data-osc-map-card]');
  const cardKicker = root.querySelector<HTMLParagraphElement>('[data-osc-map-card-kicker]');
  const cardTitle = root.querySelector<HTMLParagraphElement>('[data-osc-map-card-title]');
  const cardMeta = root.querySelector<HTMLParagraphElement>('[data-osc-map-card-meta]');
  const cardNote = root.querySelector<HTMLParagraphElement>('[data-osc-map-card-note]');
  const cardBody = root.querySelector<HTMLDivElement>('.osc-map__card-body');
  const cardClose = root.querySelector<HTMLButtonElement>('[data-osc-map-card-close]');
  const tooltip = root.querySelector<HTMLDivElement>('[data-osc-map-tooltip]');

  if (
    !canvas ||
    !land ||
    !plane ||
    !markersLayer ||
    !clustersLayer ||
    !controls ||
    !hint ||
    !card ||
    !cardKicker ||
    !cardTitle ||
    !cardMeta ||
    !cardNote ||
    !cardBody ||
    !cardClose ||
    !tooltip
  ) {
    return;
  }

  // The land SVG stays at canvas size and its viewBox follows the visible crop
  // of the map, so high zoom levels never rasterize a huge masked layer.
  const landEl = land;
  const initialLandViewBox = landEl.viewBox.baseVal;
  const landViewWidth = initialLandViewBox.width;
  const landViewHeight = initialLandViewBox.height;

  const markers: MapMarker[] = Array.from(
    markersLayer.querySelectorAll<HTMLButtonElement>('[data-osc-map-marker]')
  ).map(element => ({
    el: element,
    id: element.dataset.id ?? '',
    xPct: Number(element.dataset.x),
    yPct: Number(element.dataset.y),
    name: element.dataset.name || '',
    short: element.dataset.short || '',
    url: element.dataset.url || '',
    place: element.dataset.place || '',
    approximate: element.dataset.approximate === 'true',
    country: element.dataset.country || '',
    region: element.dataset.region || ''
  }));

  if (markers.length === 0) return;

  root.dataset.oscMapReady = 'true';

  const markerById = new Map<string, MapMarker>(markers.map(marker => [marker.id, marker]));

  markers.forEach(marker => {
    marker.el.setAttribute('aria-controls', 'osc-map-details');
    marker.el.setAttribute('aria-expanded', 'false');
  });

  let view: ViewState = {k: MIN_ZOOM, tx: 0, ty: 0};
  let planeW = 0;
  let planeH = 0;
  let canvasW = 0;
  let canvasH = 0;
  let hasMeasured = false;
  let selectedId: string | null = null;
  let currentClusters: CurrentCluster[] = [];
  let cardLink: HTMLAnchorElement | null = null;
  let closeFocusId: string | null = null;
  let expandedKey: string | null = null;
  let pinnedKey: string | null = null;
  let hoverGuard: HoverGuard | null = null;
  let tooltipTarget: Element | null = null;
  let pinnedTooltipId: string | null = null;
  let renderedExpandedKey: string | null = null;
  let activeFanAnimations: Animation[] = [];
  let collapseToken = 0;

  const clusterGroups = new WeakMap<HTMLButtonElement, MapMarker[]>();
  const pointers = new Map<number, PointerPosition>();
  let gesture: Gesture | null = null;

  const prefersReducedMotion = (): boolean =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const cancelFanAnimations = (): void => {
    collapseToken += 1;
    activeFanAnimations.forEach(animation => {
      try {
        animation.cancel();
      } catch {
        // The animation may already have finished and been removed.
      }
    });
    activeFanAnimations = [];
    root.classList.remove('is-fan-collapsing');
  };

  function updateControls() {
    if (zoomInButton) zoomInButton.disabled = view.k >= MAX_ZOOM - 0.001;
    if (zoomOutButton) zoomOutButton.disabled = view.k <= MIN_ZOOM + 0.001;
    if (resetButton) {
      resetButton.disabled =
        view.k <= MIN_ZOOM + 0.001 && Math.abs(view.tx) < 0.5 && Math.abs(view.ty) < 0.5;
    }
  }

  const updateLandViewBox = (): void => {
    if (!planeW || !planeH || !canvasW || !canvasH) return;

    const x = (-view.tx / view.k / planeW) * landViewWidth;
    const y = (-view.ty / view.k / planeH) * landViewHeight;
    const width = (canvasW / view.k / planeW) * landViewWidth;
    const height = (canvasH / view.k / planeH) * landViewHeight;

    landEl.setAttribute(
      'viewBox',
      `${x.toFixed(4)} ${y.toFixed(4)} ${width.toFixed(4)} ${height.toFixed(4)}`
    );
  };

  const applyTransform = (): void => {
    plane.style.transform = `translate(${view.tx}px, ${view.ty}px) scale(${view.k})`;
    plane.style.setProperty('--osc-map-inv-scale', (1 / view.k).toFixed(5));
    updateLandViewBox();
    updateControls();
  };

  const clampView = () => {
    view.k = clamp(view.k, MIN_ZOOM, MAX_ZOOM);

    const scaledW = planeW * view.k;
    const scaledH = planeH * view.k;

    if (scaledW <= canvasW + 0.5) {
      view.tx = (canvasW - scaledW) / 2;
    } else {
      view.tx = clamp(view.tx, canvasW - scaledW, 0);
    }

    if (scaledH <= canvasH + 0.5) {
      view.ty = (canvasH - scaledH) / 2;
    } else {
      view.ty = clamp(view.ty, canvasH - scaledH, 0);
    }
  };

  const syncSize = (preserveCenter: boolean): boolean => {
    const previous = {planeW, planeH, canvasW, canvasH, view: {...view}};

    canvasW = canvas.clientWidth;
    canvasH = canvas.clientHeight;
    planeW = plane.offsetWidth;
    planeH = plane.offsetHeight;

    if (!canvasW || !canvasH || !planeW || !planeH) return false;

    if (preserveCenter && hasMeasured && previous.planeW && previous.planeH) {
      const centerX = (previous.canvasW / 2 - previous.view.tx) / (previous.view.k * previous.planeW);
      const centerY = (previous.canvasH / 2 - previous.view.ty) / (previous.view.k * previous.planeH);

      view = {
        k: previous.view.k,
        tx: canvasW / 2 - centerX * previous.view.k * planeW,
        ty: canvasH / 2 - centerY * previous.view.k * planeH
      };
    }

    hasMeasured = true;
    clampView();
    applyTransform();
    return true;
  };

  /* ---------- Clustering ---------- */

  const describeArea = (group: MapMarker[]): string => {
    const countries = [...new Set(group.map(marker => marker.country).filter(Boolean))];
    const regions = [...new Set(group.map(marker => marker.region).filter(Boolean))];

    if (countries.length === 1) return countries[0];
    if (countries.length > 1 && countries.length <= 3) {
      return `${countries.slice(0, -1).join(', ')} and ${countries.at(-1)}`;
    }
    if (regions.length === 1) return regions[0];
    return 'this area';
  };

  const groupKey = (group: MapMarker[]): string =>
    group.map(marker => marker.id).sort().join('|');

  const compactCommunityName = (name: string): string => {
    const compact = name.replace(/^Open (?:Science|Scholarship) Community\s+/i, '');
    return compact.charAt(0).toUpperCase() + compact.slice(1);
  };

  // Merge the closest cluster centroids within each country until every pair
  // is further apart than the threshold. Using centroids avoids chains joining
  // a whole region into one bubble, and never merges across country borders.
  const clusterMarkers = (zoom: number = view.k, source: MapMarker[] = markers): MapMarker[][] => {
    const threshold = CLUSTER_DISTANCE / zoom;
    const buckets = new Map<string, MapMarker[]>();

    source.forEach(marker => {
      const country = marker.country || '';
      if (!buckets.has(country)) buckets.set(country, []);
      buckets.get(country)?.push(marker);
    });

    const groups: MapMarker[][] = [];

    buckets.forEach(bucket => {
      const clusters = bucket.map(marker => ({
        members: [marker],
        x: (marker.xPct / 100) * planeW,
        y: (marker.yPct / 100) * planeH
      }));

      while (clusters.length > 1) {
        let bestA = -1;
        let bestB = -1;
        let bestDistance = Infinity;

        for (let i = 0; i < clusters.length; i += 1) {
          for (let j = i + 1; j < clusters.length; j += 1) {
            const distance = Math.hypot(
              clusters[i].x - clusters[j].x,
              clusters[i].y - clusters[j].y
            );
            if (distance <= threshold && distance < bestDistance) {
              bestDistance = distance;
              bestA = i;
              bestB = j;
            }
          }
        }

        if (bestA === -1) break;

        const a = clusters[bestA];
        const b = clusters[bestB];
        const count = a.members.length + b.members.length;
        const merged = {
          members: [...a.members, ...b.members],
          x: (a.x * a.members.length + b.x * b.members.length) / count,
          y: (a.y * a.members.length + b.y * b.members.length) / count
        };

        clusters.splice(bestB, 1);
        clusters.splice(bestA, 1, merged);
      }

      clusters.forEach(cluster => groups.push(cluster.members));
    });

    return groups;
  };

  // Country clusters that are close together at world scale would otherwise
  // sit on top of each other. Move only cluster bubbles apart from each other
  // and from single markers; their true centroids are shown with leader lines.
  const layoutCountryClusters = (groups: MapMarker[][]): PlacedCluster[] => {
    const clusters: PlacedCluster[] = [];
    const singles: Array<{x: number; y: number}> = [];
    const k = view.k;

    groups.forEach((group, groupIndex) => {
      if (group.length === 1) {
        const marker = group[0];
        singles.push({
          x: (marker.xPct / 100) * planeW * k,
          y: (marker.yPct / 100) * planeH * k
        });
        return;
      }

      const anchorXPct = group.reduce((sum, marker) => sum + marker.xPct, 0) / group.length;
      const anchorYPct = group.reduce((sum, marker) => sum + marker.yPct, 0) / group.length;
      const anchorX = (anchorXPct / 100) * planeW;
      const anchorY = (anchorYPct / 100) * planeH;

      clusters.push({
        group,
        groupIndex,
        anchorXPct,
        anchorYPct,
        anchorX,
        anchorY,
        x: anchorX * k,
        y: anchorY * k
      });
    });

    const scaledW = planeW * k;
    const scaledH = planeH * k;
    const minX = CLUSTER_RADIUS_PX + CLUSTER_EDGE_PAD_PX;
    const minY = CLUSTER_RADIUS_PX + CLUSTER_EDGE_PAD_PX;
    const maxX = scaledW - CLUSTER_RADIUS_PX - CLUSTER_EDGE_PAD_PX;
    const maxY = scaledH - CLUSTER_RADIUS_PX - CLUSTER_EDGE_PAD_PX;

    const separateClusters = () => {
      let moved = false;

      for (let i = 0; i < clusters.length; i += 1) {
        for (let j = i + 1; j < clusters.length; j += 1) {
          const a = clusters[i];
          const b = clusters[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let distance = Math.hypot(dx, dy);
          const minDistance = CLUSTER_RADIUS_PX * 2 + CLUSTER_GAP_PX;

          if (distance >= minDistance) continue;

          if (distance < 0.001) {
            const angle = (i * 2.399 + j * 1.618) % (Math.PI * 2);
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            distance = 1;
          }

          const push = (minDistance - distance) / 2;
          const ux = dx / distance;
          const uy = dy / distance;

          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
          moved = true;
        }
      }

      return moved;
    };

    const separateFromSingles = () => {
      let moved = false;

      clusters.forEach(cluster => {
        singles.forEach(single => {
          let dx = cluster.x - single.x;
          let dy = cluster.y - single.y;
          let distance = Math.hypot(dx, dy);
          const minDistance = CLUSTER_RADIUS_PX + SINGLE_RADIUS_PX + SINGLE_GAP_PX;

          if (distance >= minDistance) return;

          if (distance < 0.001) {
            const angle = cluster.groupIndex * 2.399 + 0.7;
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            distance = 1;
          }

          const push = minDistance - distance;
          cluster.x += (dx / distance) * push;
          cluster.y += (dy / distance) * push;
          moved = true;
        });
      });

      return moved;
    };

    const clampClusters = () => {
      clusters.forEach(cluster => {
        cluster.x = clamp(cluster.x, minX, maxX);
        cluster.y = clamp(cluster.y, minY, maxY);
      });
    };

    for (let iteration = 0; iteration < 100; iteration += 1) {
      const clustersMoved = separateClusters();
      const singlesMoved = separateFromSingles();
      clampClusters();
      if (!clustersMoved && !singlesMoved) break;
    }

    // Final pass with clusters only, so bubbles never sit on top of each other
    // even when a tight group of single markers prevents full convergence above.
    for (let iteration = 0; iteration < 60; iteration += 1) {
      const moved = separateClusters();
      clampClusters();
      if (!moved) break;
    }

    return clusters;
  };

  // Spread an unsplittable cluster's communities around its bubble as normal
  // clickable markers, avoiding other cluster bubbles and visible markers.
  const layoutFannedMarkers = (
    cluster: PlacedCluster,
    members: MapMarker[],
    obstacles: Obstacle[]
  ): FanPosition[] => {
    const count = members.length;
    if (count < 2) return [];

    // Keep fanned markers inside the visible map viewport, not just the world
    // plane (which extends far beyond the canvas at higher zoom levels).
    const pad = FAN_RADIUS_PX + FAN_EDGE_PAD_PX;
    const minX = -view.tx + pad;
    const maxX = -view.tx + canvasW - pad;
    const minY = -view.ty + pad;
    const maxY = -view.ty + canvasH - pad;
    const centerX = clamp(cluster.x, minX, maxX);
    const centerY = clamp(cluster.y, minY, maxY);
    const radius = Math.max(23, 16 / Math.sin(Math.PI / count));
    const minFanDistance = FAN_RADIUS_PX * 2 + FAN_GAP_PX;

    const buildRing = (startAngle: number): FanPosition[] =>
      members.map((marker, index) => {
        const angle = startAngle + (index * Math.PI * 2) / count;
        return {
          marker,
          x: centerX + Math.cos(angle) * radius,
          y: centerY + Math.sin(angle) * radius
        };
      });

    const score = (positions: FanPosition[]): number => {
      let total = 0;

      positions.forEach(position => {
        const overflowX = Math.max(0, minX - position.x, position.x - maxX);
        const overflowY = Math.max(0, minY - position.y, position.y - maxY);
        total += (overflowX + overflowY) * 10;

        obstacles.forEach(obstacle => {
          const distance = Math.hypot(position.x - obstacle.x, position.y - obstacle.y);
          const minDistance = FAN_RADIUS_PX + obstacle.r + FAN_GAP_PX;
          if (distance < minDistance) {
            const overlap = minDistance - distance;
            total += overlap * overlap;
          }
        });
      });

      return total;
    };

    let positions: FanPosition[] | null = null;
    let bestScore = Infinity;
    const rotations = 12;

    for (let step = 0; step < rotations; step += 1) {
      const candidate = buildRing(
        -Math.PI / 2 + (step * Math.PI * 2) / (rotations * count)
      );
      const candidateScore = score(candidate);
      if (candidateScore < bestScore - 0.001) {
        positions = candidate;
        bestScore = candidateScore;
      }
      if (candidateScore === 0) break;
    }

    if (!positions) return [];

    for (let iteration = 0; iteration < 80; iteration += 1) {
      let moved = false;

      for (let i = 0; i < positions.length; i += 1) {
        for (let j = i + 1; j < positions.length; j += 1) {
          const a = positions[i];
          const b = positions[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let distance = Math.hypot(dx, dy);

          if (distance >= minFanDistance) continue;

          if (distance < 0.001) {
            const angle = (i * 2.399 + j * 1.618) % (Math.PI * 2);
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            distance = 1;
          }

          const push = (minFanDistance - distance) / 2;
          const ux = dx / distance;
          const uy = dy / distance;

          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
          moved = true;
        }
      }

      positions.forEach((position, index) => {
        obstacles.forEach(obstacle => {
          let dx = position.x - obstacle.x;
          let dy = position.y - obstacle.y;
          let distance = Math.hypot(dx, dy);
          const minDistance = FAN_RADIUS_PX + obstacle.r + FAN_GAP_PX;

          if (distance >= minDistance) return;

          if (distance < 0.001) {
            const angle = index * 2.399 + 0.7;
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            distance = 1;
          }

          const push = minDistance - distance;
          position.x += (dx / distance) * push;
          position.y += (dy / distance) * push;
          moved = true;
        });

        const nextX = clamp(position.x, minX, maxX);
        const nextY = clamp(position.y, minY, maxY);
        if (nextX !== position.x || nextY !== position.y) {
          position.x = nextX;
          position.y = nextY;
          moved = true;
        }
      });

      if (!moved) break;
    }

    return positions;
  };

  /* ---------- Tooltip ---------- */

  const hideTooltip = (targetEl?: Element, force = false): void => {
    if (targetEl && tooltipTarget !== targetEl) return;

    // Leaving or blurring the selected marker should not dismiss its pinned
    // tooltip while the detail card remains open.
    if (
      !force &&
      targetEl &&
      pinnedTooltipId &&
      targetEl === markerById.get(pinnedTooltipId)?.el
    ) {
      return;
    }

    tooltipTarget = null;
    tooltip.hidden = true;
    tooltip.replaceChildren();
    tooltip.classList.remove('is-below', 'is-pinned');
  };

  const positionTooltip = (targetEl: Element): void => {
    const frame = tooltip.parentElement;
    if (!frame) return;

    const frameRect = frame.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const anchorEl = targetEl.matches('.osc-map__marker')
      ? targetEl.querySelector('.osc-map__dot') ?? targetEl
      : targetEl;
    const anchorRect = anchorEl.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    const centerX = anchorRect.left + anchorRect.width / 2 - frameRect.left;
    const minLeft = width / 2 + 8;
    const maxLeft = frameRect.width - width / 2 - 8;
    const left = maxLeft >= minLeft ? clamp(centerX, minLeft, maxLeft) : frameRect.width / 2;
    const spaceAbove = anchorRect.top - frameRect.top;
    const below = spaceAbove < height + 12;

    tooltip.classList.toggle('is-below', below);
    tooltip.style.left = `${left.toFixed(1)}px`;
    tooltip.style.top = `${(
      below ? anchorRect.bottom - frameRect.top + 8 : anchorRect.top - frameRect.top - 8
    ).toFixed(1)}px`;
  };

  const showTooltip = (targetEl: Element, fill: () => void, pinned = false): void => {
    tooltipTarget = targetEl;
    tooltip.replaceChildren();
    fill();
    tooltip.hidden = false;
    tooltip.classList.remove('is-below');
    tooltip.classList.toggle('is-pinned', pinned);
    positionTooltip(targetEl);
  };

  const restorePinnedTooltip = (): void => {
    if (!pinnedTooltipId || card.hidden) return;

    const marker = markerById.get(pinnedTooltipId);
    if (!marker || marker.el.hidden) {
      hideTooltip(undefined, true);
      return;
    }

    showTooltip(marker.el, () => fillMarkerTooltip(marker), true);
  };

  const positionPinnedTooltip = (): void => {
    if (!pinnedTooltipId || card.hidden) return;

    const marker = markerById.get(pinnedTooltipId);
    if (!marker || marker.el.hidden) return;

    if (tooltipTarget === marker.el && !tooltip.hidden) {
      positionTooltip(marker.el);
    }
  };

  const fillMarkerTooltip = (marker: MapMarker): void => {
    const title = document.createElement('p');
    title.className = 'osc-map__tooltip-title';
    title.textContent = marker.name;

    const meta = document.createElement('p');
    meta.className = 'osc-map__tooltip-meta';
    meta.textContent = [marker.short, marker.place].filter(Boolean).join(' · ');

    tooltip.append(title, meta);
  };

  const fillClusterTooltip = (group: MapMarker[]): void => {
    const title = document.createElement('p');
    title.className = 'osc-map__tooltip-title';
    title.textContent = `${describeArea(group)} · ${group.length} communities`;

    const list = document.createElement('ul');
    list.className = 'osc-map__tooltip-list';
    list.setAttribute('role', 'list');

    [...group]
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach(marker => {
        const item = document.createElement('li');
        item.textContent = compactCommunityName(marker.name);
        list.append(item);
      });

    tooltip.append(title, list);
  };

  const getClusterZoomPlan = (group: MapMarker[]): ClusterZoomPlan => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    group.forEach(marker => {
      const x = (marker.xPct / 100) * planeW;
      const y = (marker.yPct / 100) * planeH;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    });

    const spanX = Math.max(maxX - minX, 2);
    const spanY = Math.max(maxY - minY, 2);
    const padX = Math.max(36, canvasW * 0.18);
    const padY = Math.max(28, canvasH * 0.2);
    const fitK = Math.min((canvasW - padX * 2) / spanX, (canvasH - padY * 2) / spanY);
    // Grow at most fourfold per activation so a single click keeps neighbouring
    // context visible and does not jump straight to the zoom ceiling.
    const targetK = clamp(
      Math.min(Math.max(fitK, view.k * 1.6), view.k * 4),
      MIN_ZOOM,
      MAX_ZOOM
    );
    // A cluster is worth zooming toward if it can split at all within the
    // comfortable zoom ceiling. If its members remain grouped even at MAX_ZOOM
    // (for example Delft/Rotterdam), spread them out around the bubble instead.
    const willSplit =
      targetK > view.k + 0.01 && clusterMarkers(MAX_ZOOM, group).length > 1;

    return {
      targetK,
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
      willSplit
    };
  };

  const zoomToCluster = (group: MapMarker[], plan: ClusterZoomPlan): void => {
    view.k = plan.targetK;
    view.tx = canvasW / 2 - plan.centerX * plan.targetK;
    view.ty = canvasH / 2 - plan.centerY * plan.targetK;

    clampView();
    applyTransform();
    renderClusters({focusIds: group.map(marker => marker.id)});
  };

  const clearExpansion = (): void => {
    cancelFanAnimations();
    expandedKey = null;
    pinnedKey = null;
    hoverGuard = null;
  };

  const collapseHoverExpansion = ({animate = true}: {animate?: boolean} = {}): void => {
    if (!expandedKey || expandedKey === pinnedKey) return;

    const guard = hoverGuard;
    expandedKey = null;
    hoverGuard = null;

    const dots = Array.from(
      markersLayer.querySelectorAll<HTMLElement>('.osc-map__marker--fanned .osc-map__dot')
    );
    if (!animate || prefersReducedMotion() || !guard || dots.length === 0) {
      renderClusters();
      return;
    }

    cancelFanAnimations();
    const token = collapseToken;
    root.classList.add('is-fan-collapsing');

    const canvasRect = canvas.getBoundingClientRect();
    const centerX = canvasRect.left + guard.x;
    const centerY = canvasRect.top + guard.y;
    const animations: Animation[] = [];

    dots.forEach((dot, index) => {
      const rect = dot.getBoundingClientRect();
      const dx = centerX - (rect.left + rect.width / 2);
      const dy = centerY - (rect.top + rect.height / 2);
      const delay = (dots.length - 1 - index) * 6;

      animations.push(
        dot.animate(
          [
            {transform: 'translate(0px, 0px) scale(1)', opacity: 1},
            {
              transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.25)`,
              opacity: 0
            }
          ],
          {
            duration: 200,
            delay,
            easing: 'cubic-bezier(0.4, 0, 0.8, 0.3)',
            fill: 'forwards'
          }
        )
      );
    });

    clustersLayer.querySelectorAll<SVGLineElement>('.osc-map__fan-line').forEach(line => {
      animations.push(
        line.animate(
          [
            {strokeDasharray: '1', strokeDashoffset: 0, opacity: 0.42},
            {strokeDasharray: '1', strokeDashoffset: 1, opacity: 0}
          ],
          {duration: 180, easing: 'ease-in', fill: 'forwards'}
        )
      );
    });

    clustersLayer.querySelectorAll<HTMLElement>('.osc-map__cluster-anchor').forEach(anchor => {
      animations.push(
        anchor.animate([{opacity: 1}, {opacity: 0}], {
          duration: 160,
          fill: 'forwards'
        })
      );
    });

    activeFanAnimations = animations;

    const finish = (): void => {
      if (token !== collapseToken) return;
      activeFanAnimations = [];
      root.classList.remove('is-fan-collapsing');
      renderClusters();
    };

    Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
  };

  const handleClusterClick = (group: MapMarker[]): void => {
    const plan = getClusterZoomPlan(group);
    hideTooltip();

    // If the group cannot split within the comfortable zoom limit, keep the
    // map context and pin its communities around the bubble instead of
    // zooming into blank land.
    if (!plan.willSplit) {
      expandedKey = groupKey(group);
      pinnedKey = expandedKey;
      hoverGuard = null;
      clearDetails();
      renderClusters({focusIds: group.map(marker => marker.id)});
      return;
    }

    clearExpansion();
    clearDetails();
    zoomToCluster(group, plan);
  };

  function renderClusters({
    focusIds = null
  }: {focusIds?: string[] | null} = {}): void {
    const svgNS = SVG_NS;
    const groups = clusterMarkers();
    const placedClusters = layoutCountryClusters(groups);

    cancelFanAnimations();
    hideTooltip(undefined, true);
    clustersLayer!.replaceChildren();
    currentClusters = [];

    markers.forEach(marker => {
      marker.el.hidden = true;
      marker.el.classList.remove('osc-map__marker--fanned');
      marker.el.style.setProperty('--osc-x', `${marker.xPct}%`);
      marker.el.style.setProperty('--osc-y', `${marker.yPct}%`);
    });

    const singles: MapMarker[] = [];
    groups.forEach(group => {
      if (group.length === 1) {
        group[0].el.hidden = false;
        singles.push(group[0]);
      }
    });

    hoverGuard = null;
    let expandedCluster: PlacedCluster | null = null;
    if (expandedKey) {
      expandedCluster =
        placedClusters.find(cluster => groupKey(cluster.group) === expandedKey) ?? null;
      if (!expandedCluster) {
        expandedKey = null;
        pinnedKey = null;
      }
    } else {
      pinnedKey = null;
    }

    const shouldAnimateFan =
      Boolean(expandedCluster) &&
      expandedKey !== renderedExpandedKey &&
      !prefersReducedMotion();

    const bubbleClusters = placedClusters.filter(cluster => cluster !== expandedCluster);
    const obstacles: Obstacle[] = [
      ...bubbleClusters.map(cluster => ({
        x: cluster.x,
        y: cluster.y,
        r: CLUSTER_RADIUS_PX
      })),
      ...singles.map(marker => ({
        x: (marker.xPct / 100) * planeW * view.k,
        y: (marker.yPct / 100) * planeH * view.k,
        r: SINGLE_RADIUS_PX
      }))
    ];

    const linkLayer = document.createElementNS(svgNS, 'svg');
    linkLayer.setAttribute('class', 'osc-map__cluster-links');
    linkLayer.setAttribute('viewBox', `0 0 ${planeW} ${planeH}`);
    linkLayer.setAttribute('preserveAspectRatio', 'none');
    linkLayer.setAttribute('aria-hidden', 'true');
    linkLayer.setAttribute('focusable', 'false');

    let hasLinks = false;

    const addLink = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      width: number,
      className = ''
    ): SVGLineElement => {
      const line = document.createElementNS(svgNS, 'line') as SVGLineElement;
      line.setAttribute('x1', x1.toFixed(2));
      line.setAttribute('y1', y1.toFixed(2));
      line.setAttribute('x2', x2.toFixed(2));
      line.setAttribute('y2', y2.toFixed(2));
      line.setAttribute('stroke-width', (width / view.k).toFixed(4));
      if (className) {
        line.setAttribute('class', className);
        if (className === 'osc-map__fan-line') line.setAttribute('pathLength', '1');
      }
      linkLayer.append(line);
      hasLinks = true;
      return line;
    };

    const addAnchor = (xPct: number, yPct: number): HTMLSpanElement => {
      const anchor = document.createElement('span');
      anchor.className = 'osc-map__cluster-anchor';
      anchor.setAttribute('aria-hidden', 'true');
      anchor.style.setProperty('--osc-x', `${xPct.toFixed(3)}%`);
      anchor.style.setProperty('--osc-y', `${yPct.toFixed(3)}%`);
      clustersLayer!.append(anchor);
      return anchor;
    };

    bubbleClusters.forEach(cluster => {
      const {group} = cluster;
      const xPlane = cluster.x / view.k;
      const yPlane = cluster.y / view.k;
      const xPct = (xPlane / planeW) * 100;
      const yPct = (yPlane / planeH) * 100;
      const displacement = Math.hypot(
        cluster.x - cluster.anchorX * view.k,
        cluster.y - cluster.anchorY * view.k
      );

      if (displacement > 2) {
        addLink(cluster.anchorX, cluster.anchorY, xPlane, yPlane, 1.5);
        addAnchor(cluster.anchorXPct, cluster.anchorYPct);
      }

      const country = describeArea(group);
      const {willSplit} = getClusterZoomPlan(group);
      const action = willSplit
        ? 'Activate to zoom in.'
        : 'Activate to spread out these communities.';
      const label = `${group.length} communities grouped together: ${country}. ${action}`;

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'osc-map__cluster';
      button.dataset.oscMapCluster = '';
      button.style.setProperty('--osc-x', `${xPct.toFixed(3)}%`);
      button.style.setProperty('--osc-y', `${yPct.toFixed(3)}%`);
      button.setAttribute('aria-label', label);

      const count = document.createElement('span');
      count.setAttribute('aria-hidden', 'true');
      count.textContent = String(group.length);
      button.append(count);

      clusterGroups.set(button, group);
      button.addEventListener('click', () => handleClusterClick(group));
      button.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;

        // Tight clusters fan out as soon as the pointer enters them. Leave the
        // bubble in place while another fan is pinned so an open card stays
        // stable until the user zooms, resets, or activates another cluster.
        if (!willSplit && !pinnedKey) {
          expandedKey = groupKey(group);
          hoverGuard = null;
          renderClusters();
          return;
        }

        showTooltip(button, () => fillClusterTooltip(group));
      });
      button.addEventListener('pointerleave', event => {
        if (event.pointerType === 'touch') return;
        hideTooltip(button);
        if (!tooltipTarget) restorePinnedTooltip();
      });

      currentClusters.push({el: button, ids: group.map(marker => marker.id), group});
      clustersLayer!.append(button);
    });

    if (expandedCluster) {
      const {group} = expandedCluster;
      const members = [...group].sort((a, b) => a.name.localeCompare(b.name));
      const positions = layoutFannedMarkers(expandedCluster, members, obstacles);
      const fanAnimations: Animation[] = [];
      const fanAnchor = addAnchor(expandedCluster.anchorXPct, expandedCluster.anchorYPct);

      positions.forEach((position, index) => {
        const {marker} = position;
        const planeX = position.x / view.k;
        const planeY = position.y / view.k;
        const xPct = (planeX / planeW) * 100;
        const yPct = (planeY / planeH) * 100;

        marker.el.hidden = false;
        marker.el.classList.add('osc-map__marker--fanned');
        marker.el.style.setProperty('--osc-x', `${xPct.toFixed(3)}%`);
        marker.el.style.setProperty('--osc-y', `${yPct.toFixed(3)}%`);

        const line = addLink(
          expandedCluster.anchorX,
          expandedCluster.anchorY,
          planeX,
          planeY,
          1.25,
          'osc-map__fan-line'
        );

        if (shouldAnimateFan) {
          const dot = marker.el.querySelector<HTMLElement>('.osc-map__dot');
          const dx = expandedCluster.x - position.x;
          const dy = expandedCluster.y - position.y;

          if (dot) {
            fanAnimations.push(
              dot.animate(
                [
                  {
                    transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.2)`,
                    opacity: 0
                  },
                  {transform: 'translate(0px, 0px) scale(1)', opacity: 1}
                ],
                {
                  duration: 260,
                  delay: index * 18,
                  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
                  fill: 'backwards'
                }
              )
            );
          }

          fanAnimations.push(
            line.animate(
              [
                {strokeDasharray: '1', strokeDashoffset: 1, opacity: 0},
                {strokeDasharray: '1', strokeDashoffset: 0, opacity: 0.42}
              ],
              {
                duration: 240,
                delay: index * 18 + 30,
                easing: 'ease-out',
                fill: 'backwards'
              }
            )
          );
        }
      });

      if (shouldAnimateFan) {
        fanAnimations.push(
          fanAnchor.animate([{opacity: 0}, {opacity: 1}], {
            duration: 200,
            delay: 20,
            fill: 'backwards'
          })
        );
        activeFanAnimations.push(...fanAnimations);
      }

      if (expandedKey !== pinnedKey) {
        const centerX = view.tx + expandedCluster.x;
        const centerY = view.ty + expandedCluster.y;
        let radius = 26;

        positions.forEach(position => {
          radius = Math.max(
            radius,
            Math.hypot(view.tx + position.x - centerX, view.ty + position.y - centerY) + 26
          );
        });

        hoverGuard = {x: centerX, y: centerY, radius};
      }
    }

    renderedExpandedKey = expandedCluster ? expandedKey : null;

    if (hasLinks) clustersLayer!.prepend(linkLayer);

    markersLayer!.hidden = false;
    clustersLayer!.hidden = currentClusters.length === 0 && !expandedCluster;

    restorePinnedTooltip();

    if (!focusIds) return;

    const centerX = ((canvasW / 2 - view.tx) / view.k / planeW) * 100;
    const centerY = ((canvasH / 2 - view.ty) / view.k / planeH) * 100;
    const candidates = focusIds
      .map(id => markerById.get(id))
      .filter((marker): marker is MapMarker => Boolean(marker && !marker.el.hidden));

    // Prefer the member closest to the new viewport centre so keyboard focus
    // lands on a visible marker after the cluster zooms in or spreads out.
    candidates.sort(
      (a, b) =>
        Math.hypot(a.xPct - centerX, a.yPct - centerY) -
        Math.hypot(b.xPct - centerX, b.yPct - centerY)
    );

    const [focusMarker] = candidates;
    if (focusMarker) {
      focusMarker.el.focus({preventScroll: true});
      return;
    }

    const focusCluster = currentClusters.find(cluster =>
      cluster.ids.some(id => focusIds.includes(id))
    );
    focusCluster?.el.focus({preventScroll: true});
  }

  /* ---------- View changes ---------- */

  const zoomAround = (nextK: number, focalX: number, focalY: number): void => {
    const nextZoom = clamp(nextK, MIN_ZOOM, MAX_ZOOM);
    const planeX = (focalX - view.tx) / view.k;
    const planeY = (focalY - view.ty) / view.k;

    if (Math.abs(nextZoom - view.k) > 0.0001) {
      clearExpansion();
    }

    view.k = nextZoom;
    view.tx = focalX - planeX * nextZoom;
    view.ty = focalY - planeY * nextZoom;

    clampView();
    applyTransform();
    renderClusters();
  };

  const zoomAtCenter = (factor: number): void => {
    zoomAround(view.k * factor, canvasW / 2, canvasH / 2);
  };

  const panBy = (dx: number, dy: number): void => {
    view.tx += dx;
    view.ty += dy;
    clampView();
    applyTransform();
    positionPinnedTooltip();
  };

  const resetView = (): void => {
    clearExpansion();
    view = {k: MIN_ZOOM, tx: 0, ty: 0};
    clampView();
    applyTransform();
    renderClusters();
  };

  /* ---------- Community details ---------- */

  const removeCardLink = (): void => {
    cardLink?.remove();
    cardLink = null;
  };

  const addCardLink = (marker: MapMarker): void => {
    removeCardLink();

    const link = document.createElement('a');
    link.className = 'button osc-map__card-link';
    link.dataset.oscMapCardLink = '';
    link.dataset.buttonVariant = 'primary';
    link.setAttribute('data-small-button', '');
    link.href = marker.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Visit website';
    link.setAttribute('aria-label', `Visit website: ${marker.name} (opens in a new tab)`);

    cardBody.append(link);
    cardLink = link;
  };

  const clearDetails = (): void => {
    selectedId = null;
    closeFocusId = null;
    pinnedTooltipId = null;
    hideTooltip(undefined, true);
    card.hidden = true;
    hint.hidden = false;
    cardNote.hidden = false;
    removeCardLink();
    markers.forEach(marker => {
      marker.el.setAttribute('aria-expanded', 'false');
    });
  };

  const closeCard = ({restoreFocus = false}: {restoreFocus?: boolean} = {}): void => {
    const previousId = closeFocusId;
    clearDetails();

    if (!restoreFocus) return;

    const previousMarker = previousId ? markerById.get(previousId) : null;
    if (previousMarker && !previousMarker.el.hidden) {
      previousMarker.el.focus({preventScroll: true});
    } else {
      canvas.focus({preventScroll: true});
    }
  };

  const openCard = (marker: MapMarker): void => {
    removeCardLink();
    selectedId = marker.id;
    closeFocusId = marker.id;
    pinnedTooltipId = marker.id;

    markers.forEach(item => {
      item.el.setAttribute('aria-expanded', String(item.id === marker.id));
    });

    hint.hidden = true;
    card.hidden = false;
    cardNote.hidden = false;

    cardKicker.textContent = `${marker.region}${marker.short ? ` · ${marker.short}` : ''}`;
    cardTitle.textContent = marker.name;
    cardMeta.textContent = `${marker.place}${marker.approximate ? ' · Approximate location' : ''}`;

    if (marker.url) {
      cardNote.textContent = 'External website — opens in a new tab.';
      addCardLink(marker);
    } else {
      cardNote.textContent = 'External website not listed.';
      removeCardLink();
    }

    showTooltip(marker.el, () => fillMarkerTooltip(marker), true);
  };

  markers.forEach(marker => {
    marker.el.addEventListener('click', () => {
      if (marker.el.classList.contains('osc-map__marker--fanned') && expandedKey) {
        pinnedKey = expandedKey;
        hoverGuard = null;
      }
      openCard(marker);
    });
    marker.el.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      const isPinned = pinnedTooltipId === marker.id && !card.hidden;
      showTooltip(marker.el, () => fillMarkerTooltip(marker), isPinned);
    });
    marker.el.addEventListener('pointerleave', event => {
      if (event.pointerType === 'touch') return;
      hideTooltip(marker.el);
      if (!tooltipTarget) restorePinnedTooltip();
    });
  });

  root.addEventListener('focusin', event => {
    const target = closestFromEvent(
      event,
      '[data-osc-map-marker], [data-osc-map-cluster]'
    ) as HTMLElement | null;
    if (!target || !target.matches(':focus-visible')) return;

    if (target.matches('[data-osc-map-cluster]')) {
      const group = clusterGroups.get(target as HTMLButtonElement);
      if (group) showTooltip(target, () => fillClusterTooltip(group));
      return;
    }

    const marker = markerById.get(target.dataset.id ?? '');
    if (marker) {
      const isPinned = pinnedTooltipId === marker.id && !card.hidden;
      showTooltip(target, () => fillMarkerTooltip(marker), isPinned);
    }
  });

  root.addEventListener('focusout', event => {
    const target = closestFromEvent(
      event,
      '[data-osc-map-marker], [data-osc-map-cluster]'
    );
    if (target) {
      hideTooltip(target);
      if (!tooltipTarget) restorePinnedTooltip();
    }
  });

  cardClose.addEventListener('click', () => closeCard({restoreFocus: true}));

  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;

    if (!card.hidden) {
      event.preventDefault();
      closeCard({restoreFocus: true});
    } else if (tooltipTarget) {
      hideTooltip();
    }
  });

  /* ---------- Controls and keyboard ---------- */

  zoomInButton?.addEventListener('click', () => zoomAtCenter(ZOOM_STEP));
  zoomOutButton?.addEventListener('click', () => zoomAtCenter(1 / ZOOM_STEP));
  resetButton?.addEventListener('click', resetView);

  canvas.addEventListener('keydown', event => {
    if (event.target !== canvas) return;

    let handled = true;

    switch (event.key) {
      case 'ArrowLeft':
        panBy(KEYBOARD_PAN, 0);
        break;
      case 'ArrowRight':
        panBy(-KEYBOARD_PAN, 0);
        break;
      case 'ArrowUp':
        panBy(0, KEYBOARD_PAN);
        break;
      case 'ArrowDown':
        panBy(0, -KEYBOARD_PAN);
        break;
      case '+':
      case '=':
        zoomAtCenter(ZOOM_STEP);
        break;
      case '-':
      case '_':
        zoomAtCenter(1 / ZOOM_STEP);
        break;
      case '0':
      case 'Home':
        resetView();
        break;
      default:
        handled = false;
    }

    if (handled) event.preventDefault();
  });

  canvas.addEventListener(
    'wheel',
    event => {
      if (!event.ctrlKey && !event.metaKey) return;

      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const focalX = event.clientX - rect.left;
      const focalY = event.clientY - rect.top;
      const factor = Math.exp(-event.deltaY * 0.002);
      zoomAround(view.k * factor, focalX, focalY);
    },
    {passive: false}
  );

  canvas.addEventListener('dblclick', event => {
    if (closestFromEvent(event, 'button, a')) return;

    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const focalX = event.clientX - rect.left;
    const focalY = event.clientY - rect.top;
    zoomAround(view.k * 2, focalX, focalY);
  });

  /* ---------- Pointer pan and pinch zoom ---------- */

  const startGesture = () => {
    const points = Array.from(pointers.values());

    if (points.length === 1) {
      gesture = {
        type: 'pan',
        startX: points[0].x,
        startY: points[0].y,
        tx: view.tx,
        ty: view.ty
      };
      return;
    }

    if (points.length >= 2) {
      const [a, b] = points;
      const rect = canvas.getBoundingClientRect();
      const midX = (a.x + b.x) / 2 - rect.left;
      const midY = (a.y + b.y) / 2 - rect.top;

      gesture = {
        type: 'pinch',
        startDistance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        startK: view.k,
        planeX: (midX - view.tx) / view.k,
        planeY: (midY - view.ty) / view.k
      };
      return;
    }

    gesture = null;
  };

  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (closestFromEvent(event, 'button, a')) return;

    collapseHoverExpansion({animate: false});
    hideTooltip(undefined, true);
    restorePinnedTooltip();
    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    canvas.setPointerCapture(event.pointerId);
    root.classList.add('is-panning');
    startGesture();
  });

  canvas.addEventListener('pointermove', event => {
    if (
      expandedKey &&
      expandedKey !== pinnedKey &&
      hoverGuard &&
      event.pointerType !== 'touch'
    ) {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const overFanned = Boolean(closestFromEvent(event, '.osc-map__marker--fanned'));

      if (!overFanned && Math.hypot(x - hoverGuard.x, y - hoverGuard.y) > hoverGuard.radius) {
        collapseHoverExpansion();
        return;
      }
    }

    if (!pointers.has(event.pointerId) || !gesture) return;

    pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});

    if (gesture.type === 'pan' && pointers.size === 1) {
      const point = pointers.values().next().value;
      if (!point) return;
      view.tx = gesture.tx + (point.x - gesture.startX);
      view.ty = gesture.ty + (point.y - gesture.startY);
      clampView();
      applyTransform();
      positionPinnedTooltip();
      return;
    }

    if (gesture.type === 'pinch' && pointers.size >= 2) {
      const [a, b] = Array.from(pointers.values());
      const rect = canvas.getBoundingClientRect();
      const midX = (a.x + b.x) / 2 - rect.left;
      const midY = (a.y + b.y) / 2 - rect.top;
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const nextK = clamp(gesture.startK * (distance / gesture.startDistance), MIN_ZOOM, MAX_ZOOM);

      clearExpansion();
      view.k = nextK;
      view.tx = midX - gesture.planeX * nextK;
      view.ty = midY - gesture.planeY * nextK;
      clampView();
      applyTransform();
      renderClusters();
    }
  });

  const endPointer = (event: PointerEvent): void => {
    if (!pointers.has(event.pointerId)) return;

    pointers.delete(event.pointerId);

    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }

    if (pointers.size === 0) {
      root.classList.remove('is-panning');
      gesture = null;
    } else {
      startGesture();
    }
  };

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    collapseHoverExpansion();
  });

  /* ---------- Start ---------- */

  canvas.tabIndex = 0;
  controls.hidden = false;

  if (syncSize(false)) {
    renderClusters();
  }

  const resizeObserver = new ResizeObserver(() => {
    if (syncSize(true)) {
      renderClusters();
    }
  });
  resizeObserver.observe(canvas);
};

document.querySelectorAll<HTMLElement>('[data-osc-map]').forEach(initOscMap);
