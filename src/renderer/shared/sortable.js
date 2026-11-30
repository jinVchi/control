// Drag to reorder. The dragged item moves live among its siblings (onMove reorders the list in
// its store); on release onEnd saves the new order. Only items of the same kind and group mix.
import { create } from 'zustand';

const useDrag = create(() => ({ drag: null })); // { kind, group, id }

// Moves the item `fromId` next to `toId` (after it, or before it). Returns the same list when nothing moves.
export function moveItem(list, fromId, toId, after) {
  const from = list.findIndex((x) => x.id === fromId);
  if (from < 0 || fromId === toId) return list;
  const rest = list.filter((x) => x.id !== fromId);
  const to = rest.findIndex((x) => x.id === toId);
  if (to < 0) return list;
  rest.splice(after ? to + 1 : to, 0, list[from]);
  return rest.every((x, i) => x === list[i]) ? list : rest;
}

// Props for the element the user grabs.
export function dragHandle({ kind, group, id, onEnd }) {
  return {
    draggable: true,
    onDragStart: (e) => {
      e.stopPropagation(); // a task row sits inside a category block
      e.dataTransfer.effectAllowed = 'move';
      useDrag.setState({ drag: { kind, group, id } });
    },
    onDragEnd: (e) => {
      e.stopPropagation();
      const done = useDrag.getState().drag;
      useDrag.setState({ drag: null });
      if (done) onEnd();
    },
  };
}

// Props for the element a dragged item can be moved over (usually the item's own row).
export function dropTarget({ kind, group, id, onMove }) {
  return {
    onDragOver: (e) => {
      const { drag } = useDrag.getState();
      if (drag?.kind !== kind || drag.group !== group) return;
      e.preventDefault();
      e.stopPropagation();
      if (drag.id === id) return;
      const box = e.currentTarget.getBoundingClientRect();
      onMove(drag.id, id, e.clientY > box.top + box.height / 2);
    },
    onDrop: (e) => {
      if (useDrag.getState().drag?.kind === kind) e.preventDefault();
    },
  };
}

export const useIsDragging = (kind, id) => useDrag((s) => s.drag?.kind === kind && s.drag.id === id);
