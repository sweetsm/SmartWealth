// Un même titre est mis en évidence dans tous les graphiques qui le contiennent.
export function activate(symbol) {
    document.documentElement.classList.toggle('following', Boolean(symbol));
    document.querySelectorAll('[data-symbol]').forEach(node => {
        node.classList.toggle('lit', Boolean(symbol) && (node.dataset.symbol === symbol || node.dataset.other === symbol));
        if (node.hasAttribute('data-pick')) node.setAttribute('aria-pressed', String(node.dataset.symbol === symbol));
    });
    document.querySelectorAll('[data-pair]').forEach(node => node.classList.toggle('lit', Boolean(symbol) && node.dataset.pair.split(' ').includes(symbol)));
}

export function watchLinks(onSelect, current) {
    const charts = '.fingerprint, .pick-list, .contrib, .scatter, .ribbon, .weave, .doses, .effects';
    const target = event => event.target.closest?.(charts) && event.target.closest('[data-symbol]');
    document.addEventListener('pointerover', event => {
        if (event.pointerType !== 'mouse') return;
        const node = target(event);
        if (node) activate(node.dataset.symbol);
        else if (event.target.closest?.(charts)) activate(current());
    });
    document.addEventListener('pointerout', event => {
        if (event.pointerType === 'mouse' && target(event) && !event.relatedTarget?.closest?.(charts)) activate(current());
    });
    document.addEventListener('click', event => {
        const node = target(event);
        // Dans l'atelier, le survol relie les graphiques, mais un clic sert à déplacer ou à écrire.
        if (!node || node.closest('.lab')) return;
        const fromButton = node.hasAttribute('data-pick');
        const { symbol } = node.dataset;
        onSelect(symbol);
        if (fromButton) document.querySelector(`${node.closest('.ribbon') ? '.ribbon' : '.pick-list'} [data-symbol="${CSS.escape(symbol)}"]`)?.focus({ preventScroll: true });
    });
}

// Repère la section lue pour la navigation.
export function watchChapters(nav) {
    const links = [...nav.querySelectorAll('a')];
    // Le renflement du fil suit la section lue, ou celle que l'on survole.
    const point = link => nav.style.setProperty('--here', `${link.offsetTop + link.offsetHeight / 2}px`);
    nav.addEventListener('pointerover', event => { const link = event.target.closest('a'); if (link) point(link); });
    nav.addEventListener('pointerleave', () => { const link = nav.querySelector('[aria-current]'); if (link) point(link); });
    const mark = id => links.forEach(link => {
        const here = link.hash === `#${id}`;
        if (here) point(link);
        if (here === (link.getAttribute('aria-current') === 'true')) return;
        if (here) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
        if (here && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: link.offsetLeft - nav.clientWidth / 2 + link.offsetWidth / 2, behavior: 'instant' });
    });
    let waiting = 0;
    const update = () => {
        const visible = links.filter(l => !l.hidden).map(l => document.getElementById(l.hash.slice(1)));
        const line = innerHeight * 0.35;
        const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
        mark((atEnd && scrollY > 0 ? visible.at(-1) : visible.findLast(s => s.getBoundingClientRect().top <= line) ?? visible[0]).id);
    };
    addEventListener('scroll', () => { cancelAnimationFrame(waiting); waiting = requestAnimationFrame(update); }, { passive: true });
    // La page change de hauteur à chaque calcul : le repère est alors revu.
    new ResizeObserver(update).observe(document.body);
}
