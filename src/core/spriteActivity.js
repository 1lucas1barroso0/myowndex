/** One observer and one preference subscription serve the whole collection.
 * Offscreen or background-tab sprites release their animated image source;
 * the browser can stop decoding frames without an interval per Pokémon. */
export const createSpriteActivityRegistry = ({ window: browserWindow, document: browserDocument } = {}) => {
    const subscriptions = new Map();
    let observer = null;
    let modalObserver = null;
    let motionQuery = null;
    let queued = false;
    const changed = new Set();
    let refreshAll = false;
    const publish = () => {
        queued = false;
        const pageVisible = !browserDocument?.hidden;
        const reducedMotion = Boolean(motionQuery?.matches);
        const modals = [...(browserDocument?.querySelectorAll?.('dialog[open],[aria-modal="true"]') || [])];
        const activeModal = modals.filter(modal => !modal.closest?.("[inert],[hidden]") && Boolean(modal.getClientRects?.().length)).at(-1);
        const elements = refreshAll ? subscriptions.keys() : [...changed];
        changed.clear();
        refreshAll = false;
        for (const element of elements) {
            const subscription = subscriptions.get(element);
            if (!subscription) continue;
            const covered = Boolean(element.closest?.("[inert],[hidden]")) || Boolean(activeModal && !activeModal.contains(element));
            const state = { ready: true, visible: subscription.visible && pageVisible && !covered, reducedMotion };
            if (subscription.lastState?.visible === state.visible && subscription.lastState?.reducedMotion === state.reducedMotion) continue;
            subscription.lastState = state;
            for (const listener of subscription.listeners) listener(state);
        }
    };
    const schedule = (all = true) => {
        if (all) refreshAll = true;
        if (queued) return;
        queued = true;
        queueMicrotask(publish);
    };
    const start = () => {
        motionQuery = browserWindow?.matchMedia?.("(prefers-reduced-motion: reduce)") || null;
        motionQuery?.addEventListener?.("change", schedule);
        browserDocument?.addEventListener?.("visibilitychange", schedule);
        const Observer = browserWindow?.IntersectionObserver;
        if (Observer) observer = new Observer(entries => {
            for (const entry of entries) {
                const subscription = subscriptions.get(entry.target);
                if (subscription && subscription.visible !== entry.isIntersecting) {
                    subscription.visible = entry.isIntersecting;
                    changed.add(entry.target);
                }
            }
            if (changed.size) schedule(false);
        }, { rootMargin: browserWindow.navigator?.connection?.saveData ? "0px" : "320px 0px", threshold: 0 });
        const ModalObserver = browserWindow?.MutationObserver;
        if (ModalObserver && browserDocument?.body) {
            // Text edits, counters and ordinary list updates cannot cover a sprite.
            // Scan the registry only when a modal or visibility boundary changes.
            const boundary = 'dialog,[aria-modal="true"],[inert],[hidden]';
            modalObserver = new ModalObserver(records => {
                if (records.some(record => record.type === "attributes" ||
                    [...record.addedNodes, ...record.removedNodes].some(node =>
                        node.nodeType === 1 && (node.matches?.(boundary) || node.querySelector?.(boundary))))) schedule();
            });
            modalObserver.observe(browserDocument.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["inert", "hidden", "open", "aria-modal"] });
        }
    };
    const stop = () => {
        observer?.disconnect();
        observer = null;
        modalObserver?.disconnect();
        modalObserver = null;
        motionQuery?.removeEventListener?.("change", schedule);
        browserDocument?.removeEventListener?.("visibilitychange", schedule);
        motionQuery = null;
    };
    return {
        subscribe(element, listener) {
            if (!element) return () => {};
            if (!subscriptions.size) start();
            let subscription = subscriptions.get(element);
            if (!subscription) {
                subscription = { visible: !observer, listeners: new Set(), lastState: null };
                subscriptions.set(element, subscription);
                observer?.observe(element);
            }
            subscription.listeners.add(listener);
            subscription.lastState = null;
            changed.add(element);
            schedule(false);
            return () => {
                subscription.listeners.delete(listener);
                if (!subscription.listeners.size) {
                    observer?.unobserve(element);
                    changed.delete(element);
                    subscriptions.delete(element);
                }
                if (!subscriptions.size) stop();
            };
        },
    };
};

let registry = null;
export const subscribeSpriteActivity = (element, listener) => {
    if (!registry && typeof window !== "undefined") registry = createSpriteActivityRegistry({ window, document });
    return registry?.subscribe(element, listener) || (() => {});
};
