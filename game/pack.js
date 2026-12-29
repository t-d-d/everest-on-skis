// What the snow is, to his skis: a few numbers, the same few for every kind. The skiing goes by these alone, and has no rules of its own for deep snow, ice or crust.
// deep: how far he sinks in, 0 (not at all) to 1 (SET.soft.depth). weight: how hard it is to push out of the way sideways, 1 on firm snow; nothing on ice, for there is nothing to push. hold: how much an edge can take before it slides, 1 on firm snow. glide: how much it rubs along his skis
// The top of a crust holds until it breaks, and then he is in what lies under it: that is in skier.js, where what he does to it is
export const packed = ({ soft, slick, crust, gone, rock, stony, rattle }, old, heavy) => {
  const top = crust * (1 - gone);
  return {
    deep: soft,
    weight: (1 + heavy * soft) * (1 - slick),
    hold: (1 - old * 0.15) * (1 - slick * 0.8) * (1 - top * 0.12) * (1 - rock * 0.4) * (1 - 0.35 * Math.min(1, rattle)),
    glide: 0.032 - slick * 0.016 - top * 0.006 + stony * 0.36,
  };
};
