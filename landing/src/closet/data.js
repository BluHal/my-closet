export const SECTIONS = [
  { id: 'tops', name: 'Tops', hanging: true },
  { id: 'outerwear', name: 'Outerwear', hanging: true },
  { id: 'bottoms', name: 'Bottoms', hanging: true },
  { id: 'one-pieces', name: 'One-pieces', hanging: true },
  { id: 'shoes', name: 'Shoes', hanging: false },
  { id: 'bags', name: 'Bags', hanging: false },
  { id: 'accessories', name: 'Accessories', hanging: false },
  { id: 'uncategorized', name: 'Uncategorized', hanging: null },
];

const entries = [
  ['Cable knit', 'Ecru', 'tops', ['Knitwear', 'Long sleeves']],
  ['Weekday shirt', 'Blue', 'tops', ['Stripes', 'Long sleeves']],
  ['Everyday tee', 'Black', 'tops', ['T-shirt', 'Short sleeves']],
  ['Linen top', 'Rust', 'tops', ['Sleeveless']],
  ['Chore jacket', 'Olive', 'outerwear', ['Pockets', 'Cotton']],
  ['Denim jacket', 'Blue', 'outerwear', ['Denim', 'Pockets']],
  ['Wool coat', 'Camel', 'outerwear', ['Long', 'Winter']],
  ['Button cardigan', 'Black', 'outerwear', ['Knitwear', 'Buttons']],
  ['Straight jeans', 'Indigo', 'bottoms', ['Denim', 'Straight leg']],
  ['Wide-leg trousers', 'Navy', 'bottoms', ['Wide leg']],
  ['Pleated skirt', 'Cream', 'bottoms', ['Pleats']],
  ['Floral piece', 'Multicolor', 'uncategorized', ['Floral']],
  ['Everyday sneakers', 'Off-white', 'shoes', ['Low tops']],
  ['Leather loafers', 'Brown', 'shoes', ['Slip-on']],
  ['Leather tote', 'Cognac', 'bags', ['Tote']],
  ['Everyday belt', 'Brown', 'accessories', ['Belt']],
];

export const SAMPLE_ITEMS = entries.map(([name, color, section, tags], index) => ({
  id: `sample-${index}`, name, color, section, tags,
  photo: { kind: 'atlas', index }, sample: true,
}));

