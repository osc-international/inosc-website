// Click-to-load Vimeo facade: avoids loading the third-party player until requested.
const embeds = document.querySelectorAll('[data-vimeo-id]');

embeds.forEach(embed => {
  const trigger = embed.querySelector('[data-vimeo-load]');
  if (!trigger) return;

  trigger.addEventListener('click', event => {
    event.preventDefault();
    const id = embed.dataset.vimeoId;
    const iframe = document.createElement('iframe');
    iframe.src = `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1&app_id=122963`;
    iframe.title = embed.dataset.vimeoTitle || 'Open Science Community video';
    iframe.allow = 'autoplay; fullscreen; picture-in-picture; clipboard-write';
    iframe.allowFullscreen = true;
    embed.replaceChildren(iframe);
    iframe.focus();
  });
});
