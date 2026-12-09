const gallery = document.querySelector('.project-flow');

if (gallery && typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function') {
    const dialog = document.createElement('dialog');
    dialog.className = 'project-viewer';
    dialog.setAttribute('aria-labelledby', 'project-image-caption');
    dialog.innerHTML = `
        <div class="project-viewer-bar">
            <p id="project-image-caption"></p>
            <button class="text-btn" type="button" autofocus>닫기 <span aria-hidden="true">✕</span></button>
        </div>
        <img alt="">
        <p class="project-image-error" hidden>이미지를 불러오지 못했습니다.</p>
    `;

    const caption = dialog.querySelector('#project-image-caption');
    const closeButton = dialog.querySelector('button');
    const preview = dialog.querySelector('img');
    const error = dialog.querySelector('.project-image-error');
    let opener;

    document.body.append(dialog);

    gallery.querySelectorAll('figure').forEach(figure => {
        const link = figure.querySelector('a');
        const thumbnail = figure.querySelector('img');
        const description = figure.querySelector('figcaption').textContent.trim();
        link.setAttribute('aria-label', description + ' 확대');
        link.setAttribute('aria-haspopup', 'dialog');

        thumbnail.addEventListener('error', () => figure.classList.add('image-unavailable'));
        if (thumbnail.complete && !thumbnail.naturalWidth) figure.classList.add('image-unavailable');
    });

    gallery.addEventListener('click', event => {
        const link = event.target.closest('figure a');
        if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        caption.textContent = link.closest('figure').querySelector('figcaption').textContent.trim();
        preview.alt = link.querySelector('img').alt;
        preview.hidden = false;
        error.hidden = true;
        preview.src = link.href;
        dialog.showModal();
    });

    preview.addEventListener('error', () => {
        preview.hidden = true;
        error.hidden = false;
    });
    closeButton.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
        preview.removeAttribute('src');
        opener?.focus({ preventScroll: true });
    });
}
