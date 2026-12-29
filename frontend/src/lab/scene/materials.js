const col = (h) => [
  parseInt(h.slice(0, 2), 16) / 255,
  parseInt(h.slice(2, 4), 16) / 255,
  parseInt(h.slice(4, 6), 16) / 255,
];
const colors = ['5cc9ee', '79d8d0', 'a994ff', '67d9ae', '70c8f6', '52dcd3', 'b398ee', 'a0efbd'].map(
    col,
  ),
  metal = col('53667b'),
  dark = col('26384d'),
  plate = col('1c3448');
export { col, colors, metal, plate, dark };
