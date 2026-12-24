// Puts today's open plans (planned units, drawn as hollow squares) into the day's units:
// each task row gets pending: [planId]. Plans whose category or task has no unit yet get a block or
// row of their own; categories follow the user's order, and units without a task stay last.
export function withPending(byCategory, planGroups, categories) {
  const blocks = byCategory.map((c) => ({ ...c, tasks: c.tasks.map((t) => ({ ...t, pending: [] })) }));
  for (const group of planGroups) {
    const open = group.items.filter((p) => !p.done);
    if (!open.length) continue;
    let block = blocks.find((b) => b.categoryId === group.categoryId);
    if (!block) blocks.push((block = { categoryId: group.categoryId, name: group.name, units: 0, tasks: [] }));
    for (const plan of open) {
      const name = plan.text || null;
      let row = block.tasks.find((t) => t.name === name);
      if (!row) block.tasks.push((row = { taskId: null, name, unitIds: [], pending: [] }));
      row.pending.push(plan.id);
    }
    block.tasks.sort((a, b) => (a.name === null) - (b.name === null));
  }
  const rank = (b) => {
    const i = categories.findIndex((c) => c.id === b.categoryId);
    return i < 0 ? categories.length : i; // deleted categories last
  };
  return blocks.sort((a, b) => rank(a) - rank(b));
}
