/* Rappel à l'apiculteur d'aller voir ses abeilles.
   - Un rappel par ruche (selon la ruche sélectionnée).
   - Bannière dans l'application + notification du navigateur (si autorisée).
   - Données stockées dans le localStorage, sans impact sur le reste de l'app. */
(function () {
    const INTERVAL_DAYS = 7;          // rappel si pas de visite depuis X jours
    const SNOOZE_HOURS = 24;          // durée du « Plus tard »
    const CHECK_EVERY_MS = 60 * 1000; // revérification périodique
    const SELECTED_KEY = 'couesnon.selectedDeviceId';

    const banner = document.getElementById('visit-reminder');
    const detail = document.getElementById('vr-detail');
    const titleEl = document.getElementById('topbar-name');
    if (!banner || !detail || !titleEl) return;

    const keyVisit = id => 'couesnon.lastVisit.' + id;
    const keySnooze = id => 'couesnon.visitSnooze.' + id;
    const keyNotified = id => 'couesnon.visitNotified.' + id;

    function read(key) {
        try { return localStorage.getItem(key); } catch { return null; }
    }
    function write(key, value) {
        try { localStorage.setItem(key, value); } catch { /* ignore */ }
    }

    function currentDevice() {
        return read(SELECTED_KEY);
    }

    function hide() { banner.style.display = 'none'; }
    function show(text) {
        detail.textContent = text;
        banner.style.display = 'flex';
    }

    /* ── Notification navigateur (une seule fois par ruche et par période) ── */
    function notify(id, text) {
        if (!('Notification' in window) || Notification.permission !== 'granted') return;

        const lastNotified = Number(read(keyNotified(id)) || 0);
        if (Date.now() - lastNotified < SNOOZE_HOURS * 3600000) return;

        const hiveName = (titleEl.textContent || '').trim() || 'votre ruche';
        try {
            new Notification('🐝 ' + hiveName, {
                body: 'Pensez à rendre visite à vos abeilles. ' + text,
                tag: 'couesnon-visit-' + id
            });
            write(keyNotified(id), String(Date.now()));
        } catch { /* ignore */ }
    }

    function askPermissionOnce() {
        if (!('Notification' in window) || Notification.permission !== 'default') return;
        // La demande doit suivre une action de l'utilisateur
        const ask = () => {
            document.removeEventListener('click', ask);
            Notification.requestPermission().then(refresh).catch(() => {});
        };
        document.addEventListener('click', ask, { once: true });
    }

    function refresh() {
        const id = currentDevice();
        if (!id) { hide(); return; }

        if (Date.now() < Number(read(keySnooze(id)) || 0)) { hide(); return; }

        const last = Number(read(keyVisit(id)) || 0);
        if (!last) {
            const msg = 'Aucune visite enregistrée pour cette ruche.';
            show(msg);
            notify(id, msg);
            return;
        }

        const days = Math.floor((Date.now() - last) / 86400000);
        if (days >= INTERVAL_DAYS) {
            const msg = 'Dernière visite il y a ' + days + ' jour' + (days > 1 ? 's' : '') + '.';
            show(msg);
            notify(id, msg);
        } else {
            hide();
        }
    }

    document.getElementById('vr-done')?.addEventListener('click', () => {
        const id = currentDevice();
        if (!id) return;
        write(keyVisit(id), String(Date.now()));
        write(keyNotified(id), '0');
        refresh();
    });

    document.getElementById('vr-snooze')?.addEventListener('click', () => {
        const id = currentDevice();
        if (!id) return;
        write(keySnooze(id), String(Date.now() + SNOOZE_HOURS * 3600000));
        refresh();
    });

    // app.js met à jour le titre à chaque changement de ruche
    new MutationObserver(refresh).observe(titleEl, {
        childList: true, characterData: true, subtree: true
    });

    // Couvre aussi deux ruches au même nom, et l'app laissée ouverte longtemps
    document.querySelector('.sidebar, #sidebar, nav')?.addEventListener('click', () => setTimeout(refresh, 0));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    setInterval(refresh, CHECK_EVERY_MS);

    askPermissionOnce();
    refresh();
})();
