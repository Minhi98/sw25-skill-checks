/**
 * The two columns of the Check tab's card (Skill Checks and Work Skills).
 *
 * Which column a group goes in is decided here, from its number of rows, and doesn't depend on
 * the window's width. (CSS columns left that to the browser, which could put a lone group on
 * the right, or jump between the two while the window was resized.) In a narrow window the
 * second column wraps below the first, so the order of the groups stays the same.
 */
const HEADER = 1.5; // a group's header and spacing, in rows

/** Group markup, in order → two columns of about the same height. One group: the left one. */
export function columnsMarkup(groups) {
  const all = groups.filter(Boolean);
  const heights = all.map((g) => HEADER + (g.match(/<li /g) ?? []).length);
  const sum = (list) => list.reduce((a, b) => a + b, 0);
  let split = all.length;
  let best = Infinity;
  for (let i = all.length; i >= 1; i--) { // from the left-heaviest, so ties fill the left first
    const height = Math.max(sum(heights.slice(0, i)), sum(heights.slice(i)));
    if (height < best) { best = height; split = i; }
  }
  return `<div class="sw25sk-groups"><div class="sw25sk-column">${all.slice(0, split).join("")}</div><div class="sw25sk-column">${all.slice(split).join("")}</div></div>`;
}
