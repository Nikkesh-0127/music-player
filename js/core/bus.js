/* ZENOVA Core Event Bus — Zero-dependency pub/sub */
(function (root) {
  'use strict';
  const Z = (root.Zenova = root.Zenova || {});

  const listeners = new Map();

  Z.bus = {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => Z.bus.off(event, fn);
    },
    off(event, fn) {
      const set = listeners.get(event);
      if (set) set.delete(fn);
    },
    emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      set.forEach((fn) => {
        try {
          fn(payload);
        } catch (err) {
          console.error('[ZENOVA Bus Error]', event, err);
        }
      });
    }
  };
})(window);
