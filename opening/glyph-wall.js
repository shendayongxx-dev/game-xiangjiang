(() => {
  "use strict";

  // Independent glyph bounds from the two 1920 × 1080 Figma boards.
  const walls = {
    arrival: { image: "street-fourth-route.jpg", glyphs: [
        [132.5,56.5,68,77.5], [209.5,56.5,63,77.5], [738,56,43.5,79], [1086.5,56,99,78.5],
        [1193.5,55,59,80.5], [1439,55,54.5,80.5], [1713.5,56.5,63,78], [654.5,145.5,49,76.5],
        [710.5,145.5,29,76], [1007.5,144.5,48,78], [1189.5,144,116.5,79.5], [1454.5,144.5,66.5,78.5],
        [1661,146,40.5,75.5], [278.5,233,68,78.5], [210,321.5,66.5,79], [522,321.5,43.5,79.5],
        [1417,321.5,42,79], [1466,322.5,65.5,77], [1707,322,58.5,78], [134,409,19,83],
        [860.5,410,58,80.5], [998,409.5,44.5,82], [180,501,31.5,80], [218,501,64,80.5],
        [492.5,500,31,82.5], [984,500,51.5,82.5], [1235,499.5,66.5,83], [1617,500,50.5,82],
        [1675,501,67.5,80], [357,592,40.5,76.5], [613,592,50.5,77], [728.5,592,60.5,77],
        [1189.5,591.5,43,78], [1461,592,48,76.5], [1650,590,96,80.5], [987.5,679,49,79],
        [166.5,767,58.5,81.5], [231.5,766.5,57.5,82], [648.5,768,95.5,79], [753,767.5,66,80],
        [1154,768,61.5,79], [1223,767,58,81], [1457,768,40.5,79.5], [1707.5,857.5,53,77.5]
      ] },
    street: { image: "street-old-town.jpg", glyphs: [
        [210.5,71.5,55.5,85.5], [275,71,74,86], [451.5,71,58.5,86], [741.5,70.5,53.5,87.5],
        [934.5,70,66,88.5], [1177,71,57.5,86.5], [1384.5,70.5,117.5,87], [189.5,168,82.5,84.5],
        [280.5,168.5,70,83], [946.5,167.5,70,85.5], [1393.5,168.5,84,83], [1485.5,166.5,75,87.5],
        [513,263.5,66.5,80.5], [771,261.5,90,85], [1673,261.5,69.5,84.5], [157,356.5,49.5,80],
        [215,355.5,88.5,81.5], [452,356,66.5,80.5], [741,354,56,84.5], [934,354,71.5,84.5],
        [1322,356.5,48,80], [1443,356,67.5,80.5], [190,448,58,86], [255.5,448,56.5,86],
        [868.5,446,106,89.5], [981,447.5,73,87], [1657.5,447.5,91.5,86.5], [620.5,545.5,73,85.5],
        [1194,543,61,90], [1426,544.5,59.5,87.5], [160,640.5,52.5,88], [219,641.5,71,85.5],
        [833,642,71,84.5], [1495.5,641,75,86.5], [134.5,736,73.5,87.5], [271.5,736.5,72.5,87],
        [493,737,68.5,86], [713,737,91,85.5], [1152.5,737,62,85.5], [1373.5,737,67.5,86],
        [1447.5,736,62.5,87.5], [1635.5,832,99.5,85], [291,926,100.5,83.5], [431,925,109.5,85.5],
        [1054.5,925.5,54.5,84.5], [1194,926.5,55,82.5], [1477,925,59,86], [1688,927,60.5,82]
      ] }
  };

  const assets = new URL("assets/", document.currentScript.src);
  const bounds = { x: 0, y: 0, width: 1920, height: 1080 };
  const svg = (tag, attributes) => {
    const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  };

  for (const [index, host] of [...document.querySelectorAll("[data-glyph-wall]")].entries()) {
    const wall = walls[host.dataset.glyphWall];
    if (!wall) continue;
    const maskId = "glyph-wall-mask-" + index;
    const scene = svg("svg", {
      class: "glyph-wall-image", "aria-hidden": "true", focusable: "false",
      viewBox: "0 0 1920 1080",
      preserveAspectRatio: host.dataset.align === "top" ? "xMidYMin slice" : "xMidYMid slice"
    });
    const mask = svg("mask", { ...bounds, id: maskId, maskUnits: "userSpaceOnUse" });
    mask.append(svg("rect", { ...bounds, fill: "white" }));
    wall.glyphs.forEach(([x, y, width, height], i) => {
      const cell = svg("rect", { x, y, width, height, fill: "black", opacity: 0, class: "glyph-wall-fade" });
      cell.style.setProperty("--glyph-period", 20 + i * 7 % 13 + "s");
      cell.style.setProperty("--glyph-offset", -(i * 37 % 101) / 4 + "s");
      mask.append(cell);
    });
    const image = svg("image", { ...bounds, mask: `url(#${maskId})` });
    image.addEventListener("load", () => { scene.dataset.ready = ""; }, { once: true });
    scene.append(mask, image);
    host.append(scene);
    image.setAttribute("href", new URL(wall.image, assets));
  }
})();
