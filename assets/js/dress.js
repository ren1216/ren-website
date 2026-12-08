/* 换装小屋：给图里的小黄团子挑帽子、围巾、气球和颜色，起好名字后送进油画草地上的大合照 */
(function () {
  'use strict';

  var BODY_SRC = 'assets/img/dress/buddy.png';
  var STORE_KEY = 'ren-dress-creations-v1';
  var MAX_MINE = 24;      /* 自己最多创作 24 只，加上 6 只预置伙伴 */
  var NAME_MAX = 12;
  var NAME_POOL = ['布丁', '汤圆', '栗子', '奶盖', '团子', '豆包', '可乐', '桃酥', '芝麻', '橘子',
                   '奶黄', '麻薯', '布蕾', '年糕', '汤包', '芋圆', '椰果', '奶酥', '小满', '阿福'];

  /* ---------- 颜色：用滤镜给原图换色 ---------- */
  var COLORS = [
    { id: 'yellow', label: '原色黄', filter: 'none', swatch: '#FFD95A' },
    { id: 'orange', label: '橘子橙', filter: 'hue-rotate(-24deg) saturate(1.06)', swatch: '#FF9E4A' },
    { id: 'pink', label: '草莓粉', filter: 'hue-rotate(-76deg) saturate(1.06) brightness(1.03)', swatch: '#FF9EB5' },
    { id: 'red', label: '西瓜红', filter: 'hue-rotate(-48deg) saturate(1.75) brightness(.96)', swatch: '#F2604F' },
    { id: 'purple', label: '葡萄紫', filter: 'hue-rotate(-136deg) saturate(1.06)', swatch: '#A98BE0' },
    { id: 'blue', label: '海盐蓝', filter: 'hue-rotate(158deg) saturate(1.06)', swatch: '#6FA8E8' },
    { id: 'green', label: '抹茶绿', filter: 'hue-rotate(72deg) saturate(1.03)', swatch: '#8CCB6B' },
    { id: 'mint', label: '薄荷青', filter: 'hue-rotate(118deg) saturate(.96)', swatch: '#7FD6C8' },
    { id: 'cream', label: '奶油白', filter: 'saturate(.3) brightness(1.08)', swatch: '#FFF3D6' }
  ];

  /* ---------- 颜色小工具：按主色推出亮部与暗部，配饰的渐变都由它生成 ---------- */
  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    var x = rgb(a), y = rgb(b), out = '#';
    for (var i = 0; i < 3; i++) {
      var v = Math.round(x[i] + (y[i] - x[i]) * t).toString(16);
      out += v.length < 2 ? '0' + v : v;
    }
    return out;
  }
  function light(hex, t) { return mix(hex, '#ffffff', t); }
  function dark(hex, t) { return mix(hex, '#6b3f12', t); }

  /* 整页只注入一次的渐变与格纹，所有小团子的配饰都引用它们 */
  var DEFS_ID = 'dress-svg-defs';
  function lin(id, base) {
    return '<linearGradient id="' + id + '" x1=".18" y1="0" x2=".82" y2="1">' +
      '<stop offset="0" stop-color="' + light(base, .4) + '"/>' +
      '<stop offset=".55" stop-color="' + base + '"/>' +
      '<stop offset="1" stop-color="' + dark(base, .24) + '"/></linearGradient>';
  }
  function rad(id, base) {
    return '<radialGradient id="' + id + '" cx=".36" cy=".3" r=".82">' +
      '<stop offset="0" stop-color="' + light(base, .62) + '"/>' +
      '<stop offset=".5" stop-color="' + base + '"/>' +
      '<stop offset="1" stop-color="' + dark(base, .2) + '"/></radialGradient>';
  }
  function injectDefs() {
    if (document.getElementById(DEFS_ID)) return;
    var s = '<svg id="' + DEFS_ID + '" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="dg-shade" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#6b3f12" stop-opacity="0"/>' +
      '<stop offset="1" stop-color="#6b3f12" stop-opacity=".3"/></linearGradient>' +
      '<pattern id="dg-gingham" width="14" height="14" patternUnits="userSpaceOnUse">' +
      '<rect width="14" height="14" fill="#FBF1E0"/>' +
      '<rect width="7" height="14" fill="#D8433B" fill-opacity=".55"/>' +
      '<rect width="14" height="7" fill="#D8433B" fill-opacity=".55"/></pattern>';
    HATS.forEach(function (h) { if (h.base) s += lin('dg-h-' + h.id, h.base); });
    SCARVES.forEach(function (c) { if (c.base) s += lin('dg-s-' + c.id, c.base); });
    CLOTHES.forEach(function (c) { if (c.base) s += lin('dg-c-' + c.id, c.base); });
    BALLOONS.forEach(function (b) { if (b.color) s += rad('dg-b-' + b.id, b.color); });
    document.body.insertAdjacentHTML('afterbegin', s + '</defs></svg>');
  }

  /* ---------- 帽子（viewBox 0 0 200 120，底边中点落在头顶） ---------- */
  function flower(x, y, r, petal, core) {
    var s = '<g transform="translate(' + x + ',' + y + ')">';
    for (var i = 0; i < 5; i++) {
      var a = (i * 72 - 90) * Math.PI / 180;
      s += '<circle cx="' + (Math.cos(a) * r * 0.62).toFixed(1) + '" cy="' + (Math.sin(a) * r * 0.62).toFixed(1) +
           '" r="' + (r * 0.52).toFixed(1) + '" fill="' + petal + '"/>';
    }
    return s + '<circle r="' + (r * 0.4).toFixed(1) + '" fill="' + core + '"/></g>';
  }
  function pompom(cx, cy, r, base) {              /* 绒球：一圈小圆球堆出毛茸茸的边 */
    var s = '';
    for (var i = 0; i < 9; i++) {
      var a = i * 40 * Math.PI / 180;
      s += '<circle cx="' + (cx + Math.cos(a) * r * 0.7).toFixed(1) + '" cy="' + (cy + Math.sin(a) * r * 0.7).toFixed(1) +
           '" r="' + (r * 0.48).toFixed(1) + '" fill="' + base + '"/>';
    }
    s += '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.78).toFixed(1) + '" fill="' + base + '"/>';
    return s + '<circle cx="' + (cx - r * 0.28).toFixed(1) + '" cy="' + (cy - r * 0.3).toFixed(1) + '" r="' + (r * 0.36).toFixed(1) + '" fill="#fff" opacity=".6"/>';
  }
  function star(cx, cy, r, fill) {
    var pts = '';
    for (var i = 0; i < 10; i++) {
      var a = (-90 + i * 36) * Math.PI / 180, rr = i % 2 ? r * 0.45 : r;
      pts += (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1) + ' ';
    }
    return '<polygon points="' + pts + '" fill="' + fill + '" stroke="' + fill + '" stroke-width="1.5" stroke-linejoin="round"/>';
  }

  /* 毛线帽：罗纹帽身 + 翻边帽檐，参考图里的针织帽都走这里 */
  var DOME = 'M24,90 C24,10 176,10 176,90 Z';
  var BRIM = 'M12,80 Q100,44 188,80 A9,9 0 0 1 190,114 Q100,78 10,114 A9,9 0 0 1 12,80 Z';
  function archY(x, top) {                        /* 帽檐上下两条弧线在 x 处的高度 */
    var t = (x - 12) / 176;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    return (top ? 80 : 114) - 72 * t * (1 - t);
  }
  function knitHat(id, o) {
    var g = 'url(#dg-h-' + id + ')';
    var rib = o.gingham ? '#A8322B' : dark(o.base, .24);
    var brimColor = o.brim || o.base;
    var x, i, k;
    var s = '<path d="' + DOME + '" fill="' + (o.gingham ? 'url(#dg-gingham)' : g) + '"/>';
    for (i = 1; i < 12; i++) {                    /* 帽身罗纹：从帽檐收向帽顶 */
      x = 30 + 140 * i / 12;
      s += '<path d="M' + x.toFixed(1) + ',84 Q' + (100 + (x - 100) * 0.9).toFixed(1) + ',48 ' +
           (100 + (x - 100) * 0.34).toFixed(1) + ',32" stroke="' + rib + '" stroke-opacity=".3" stroke-width="2.6" stroke-linecap="round" fill="none"/>';
    }
    s += '<path d="' + DOME + '" fill="url(#dg-shade)"/>';
    if (o.fur) {                                  /* 毛绒帽檐 */
      s += '<path d="' + BRIM + '" fill="#F6ECD9"/>';
      for (k = 0; k <= 16; k++) {
        x = 12 + 11 * k;
        s += '<circle cx="' + x + '" cy="' + archY(x, false).toFixed(1) + '" r="8.5" fill="#F6ECD9"/>' +
             '<circle cx="' + x + '" cy="' + archY(x, true).toFixed(1) + '" r="7.5" fill="#F6ECD9"/>';
      }
      for (k = 0; k < 16; k++) {
        x = 17.5 + 11 * k;
        s += '<circle cx="' + x + '" cy="' + (archY(x, true) + 9).toFixed(1) + '" r="4.2" fill="#fff" opacity=".7"/>' +
             '<circle cx="' + x + '" cy="' + (archY(x, false) - 9).toFixed(1) + '" r="4.2" fill="#fff" opacity=".55"/>';
      }
      s += '<path d="' + BRIM + '" fill="url(#dg-shade)" opacity=".55"/>';
    } else {                                      /* 翻边帽檐 + 帽檐罗纹 */
      s += '<path d="' + BRIM + '" fill="' + (o.brim ? o.brim : g) + '"/>';
      for (k = 1; k < 14; k++) {
        x = 12 + 176 * k / 14;
        s += '<path d="M' + x.toFixed(1) + ',' + (archY(x, true) + 3).toFixed(1) + ' V' + (archY(x, false) - 3).toFixed(1) +
             '" stroke="' + dark(brimColor, .28) + '" stroke-opacity=".4" stroke-width="2.6" stroke-linecap="round" fill="none"/>';
      }
      s += '<path d="' + BRIM + '" fill="url(#dg-shade)"/>';
      s += '<path d="M14,81 Q100,45 186,81" stroke="' + dark(brimColor, .4) + '" stroke-opacity=".35" stroke-width="2.5" fill="none"/>';
    }
    if (o.pompom) s += pompom(100, 15, 16, o.pompom);
    return s;
  }
  function strawSvg() {
    var g = 'url(#dg-h-straw)';
    return '<ellipse cx="100" cy="104" rx="97" ry="19" fill="#C99A4E"/>' +
      '<ellipse cx="100" cy="100" rx="97" ry="19" fill="' + g + '"/>' +
      '<ellipse cx="100" cy="100" rx="95.5" ry="17.5" fill="none" stroke="#C99A4E" stroke-opacity=".5" stroke-width="2.5"/>' +
      '<path d="M42,99 C42,36 158,36 158,99 Z" fill="' + g + '"/>' +
      '<path d="M46,78 C70,88 130,88 154,78 M48,62 C72,72 128,72 152,62 M58,48 C76,56 124,56 142,48" stroke="#C99A4E" stroke-opacity=".45" stroke-width="2.2" fill="none"/>' +
      '<path d="M42,84 C72,96 128,96 158,84 L158,99 C128,109 72,109 42,99 Z" fill="#FF6F61"/>' +
      '<path d="M42,85 C72,97 128,97 158,85" stroke="#fff" stroke-opacity=".4" stroke-width="2.5" fill="none"/>' +
      '<path d="M56,76 C60,66 70,60 84,57" stroke="#fff" stroke-opacity=".6" stroke-width="6" fill="none" stroke-linecap="round"/>';
  }
  function partySvg() {
    return '<path d="M100,12 L162,112 L38,112 Z" fill="url(#dg-h-party)"/>' +
      '<path d="M81.5,41 L118.5,41 L125.4,53 L74.6,53 Z" fill="#FFD877"/>' +
      '<path d="M64.2,70 L135.8,70 L142.7,82 L57.3,82 Z" fill="#FFF7E6"/>' +
      '<path d="M46.9,100 L153.1,100 L160,112 L40,112 Z" fill="#FFD877"/>' +
      '<path d="M100,12 L162,112 L38,112 Z" fill="url(#dg-shade)"/>' +
      pompom(100, 13, 13, '#FFD877');
  }
  function crownSvg() {
    return '<path d="M28,112 L22,46 L64,78 L100,32 L136,78 L178,46 L172,112 Z" fill="url(#dg-h-crown)" stroke="#E8A21C" stroke-width="4" stroke-linejoin="round"/>' +
      '<rect x="26" y="94" width="148" height="18" rx="7" fill="url(#dg-h-crown)" stroke="#E8A21C" stroke-width="3"/>' +
      '<circle cx="22" cy="42" r="9" fill="#FF6F61"/><circle cx="100" cy="28" r="10" fill="#7FD6C8"/><circle cx="178" cy="42" r="9" fill="#FF6F61"/>' +
      '<circle cx="19" cy="39" r="3" fill="#fff" opacity=".6"/><circle cx="97" cy="25" r="3.4" fill="#fff" opacity=".6"/><circle cx="175" cy="39" r="3" fill="#fff" opacity=".6"/>' +
      '<circle cx="62" cy="103" r="5" fill="#FFF7E6"/><circle cx="100" cy="103" r="5" fill="#FF6F61"/><circle cx="138" cy="103" r="5" fill="#FFF7E6"/>';
  }
  function bowSvg() {
    var loops = 'M100,64 C74,18 22,22 22,62 C22,102 74,104 100,64 Z M100,64 C126,18 178,22 178,62 C178,102 126,104 100,64 Z';
    return '<path d="M96,66 L80,112 L98,102 Z" fill="#D9485F"/><path d="M104,66 L120,112 L102,102 Z" fill="#D9485F"/>' +
      '<path d="' + loops + '" fill="url(#dg-h-bow)"/>' +
      '<path d="' + loops + '" fill="url(#dg-shade)"/>' +
      '<path d="M40,44 C52,34 66,38 74,50" stroke="#fff" stroke-opacity=".5" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<rect x="86" y="46" width="28" height="36" rx="12" fill="#E8556B"/>';
  }
  function wreathSvg() {
    return '<path d="M14,100 C46,58 154,58 186,100" stroke="#7FB56B" stroke-width="11" fill="none" stroke-linecap="round"/>' +
      '<path d="M18,97 C48,59 152,59 182,97" stroke="#B5DD9C" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
      flower(32, 84, 15, '#FF9AA2', '#FFD877') + flower(62, 68, 15, '#FFF7E6', '#FFB84D') +
      flower(100, 61, 17, '#FFD877', '#FF8F4C') + flower(138, 68, 15, '#FF9AA2', '#FFD877') +
      flower(168, 84, 15, '#FFF7E6', '#FFB84D');
  }

  var HATS = [
    { id: 'none', label: '不戴' },
    { id: 'straw', label: '草帽', w: 62, top: 9, base: '#F3D08A', svg: strawSvg() },
    { id: 'party', label: '派对帽', w: 50, top: 5, base: '#FF8FA3', svg: partySvg() },
    { id: 'crown', label: '皇冠', w: 48, top: 10, base: '#FFC93C', svg: crownSvg() },
    { id: 'beanie', label: '毛线帽', w: 71, top: 17, x: 51, base: '#6FA8E8',
      svg: knitHat('beanie', { base: '#6FA8E8', brim: '#FFF4DC', pompom: '#FFF4DC' }) },
    { id: 'knitgreen', label: '抹茶毛线帽', w: 71, top: 17, x: 51, base: '#A9CC9C',
      svg: knitHat('knitgreen', { base: '#A9CC9C' }) },
    { id: 'pompom', label: '奶油绒球帽', w: 71, top: 17, x: 51, base: '#F3E7D0',
      svg: knitHat('pompom', { base: '#F3E7D0', pompom: '#FBF3E3' }) },
    { id: 'furhat', label: '红格毛绒帽', w: 71, top: 17, x: 51, base: '#D8433B',
      svg: knitHat('furhat', { base: '#D8433B', gingham: true, fur: true, pompom: '#FBF3E3' }) },
    { id: 'bow', label: '蝴蝶结', w: 42, top: 4, base: '#FF6F61', svg: bowSvg() },
    { id: 'flower', label: '花环', w: 66, top: 12, svg: wreathSvg() }
  ];

  /* ---------- 围巾（viewBox 0 0 240 150）：绕颈一圈，再垂下一截 ---------- */
  var WRAP = 'M20,30 Q120,72 220,30 A24,24 0 0 1 220,78 Q120,120 20,78 A24,24 0 0 1 20,30 Z';
  var WRAP_MID = 'M20,54 Q120,96 220,54';
  var END = 'M154,80 L206,68 L220,150 Q190,162 162,154 Z';
  function scarfSvg(id, base, kind) {
    var g = 'url(#dg-s-' + id + ')';
    var dk = dark(base, .3), t, x, y, i;
    var s = '<path d="' + END + '" fill="#6b3f12" fill-opacity=".16" transform="translate(4,6)"/>' +
            '<path d="' + END + '" fill="' + g + '"/>' +
            '<path d="M166,84 L178,154 M178,81 L191,157 M190,78 L203,156 M201,75 L213,151" stroke="' + dk + '" stroke-opacity=".3" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
            '<path d="M170,156 L171,168 M181,159 L182,171 M192,160 L193,172 M203,158 L204,170 M213,153 L214,165" stroke="' + dk + '" stroke-width="3.6" stroke-linecap="round" fill="none"/>' +
            '<path d="' + WRAP + '" fill="#6b3f12" fill-opacity=".16" transform="translate(0,8)"/>' +
            '<path d="' + WRAP + '" fill="' + (kind === 'gingham' ? 'url(#dg-gingham)' : g) + '"/>';
    if (kind === 'stripe') {
      s += '<path d="' + WRAP_MID + '" stroke="#FFF7E6" stroke-width="48" stroke-dasharray="14 16" fill="none"/>';
    } else if (kind === 'rib') {
      s += '<path d="' + WRAP_MID + '" stroke="' + dk + '" stroke-opacity=".28" stroke-width="48" stroke-dasharray="2.2 5.6" fill="none"/>';
    } else if (kind === 'plaid') {
      s += '<path d="' + WRAP_MID + '" stroke="#FFF0F2" stroke-opacity=".6" stroke-width="48" stroke-dasharray="15 15" fill="none"/>' +
           '<path d="' + WRAP_MID + '" stroke="#FFF7E6" stroke-width="4" fill="none"/>';
    } else if (kind === 'dot') {
      s += '<path d="M22,48 Q120,90 218,48" stroke="#FFF7E6" stroke-width="8.5" stroke-linecap="round" stroke-dasharray=".1 19" fill="none"/>' +
           '<path d="M28,60 Q120,102 212,60" stroke="#FFF7E6" stroke-width="8.5" stroke-linecap="round" stroke-dasharray=".1 19" stroke-dashoffset="9.5" fill="none"/>';
    } else if (kind === 'star') {
      for (i = 0; i < 5; i++) {
        t = 0.14 + 0.18 * i;
        x = 20 + 200 * t;
        y = 54 + 84 * t * (1 - t);
        s += star(x, y, 9, '#FFF7E6');
      }
    }
    /* 上亮下暗，再压两道褶子，看起来才像厚围巾 */
    s += '<path d="M20,70 Q120,112 220,70" stroke="#6b3f12" stroke-opacity=".2" stroke-width="14" stroke-linecap="round" fill="none"/>' +
         '<path d="M20,39 Q120,81 220,39" stroke="#fff" stroke-opacity=".38" stroke-width="9" stroke-linecap="round" fill="none"/>' +
         '<path d="M26,49 Q120,91 214,49" stroke="' + dk + '" stroke-opacity=".25" stroke-width="2.4" fill="none"/>' +
         '<path d="M26,61 Q120,103 214,61" stroke="' + dk + '" stroke-opacity=".2" stroke-width="2.4" fill="none"/>';
    return s;
  }
  var SCARVES = [
    { id: 'none', label: '不戴' },
    { id: 'stripe', label: '红白条纹', base: '#FF6F61', svg: scarfSvg('stripe', '#FF6F61', 'stripe') },
    { id: 'knit', label: '蓝色针织', base: '#6FA8E8', svg: scarfSvg('knit', '#6FA8E8', 'rib') },
    { id: 'cream', label: '奶油针织', base: '#F3E7D0', svg: scarfSvg('cream', '#F3E7D0', 'rib') },
    { id: 'gingham', label: '红格围巾', base: '#D8433B', svg: scarfSvg('gingham', '#D8433B', 'gingham') },
    { id: 'dot', label: '绿色波点', base: '#7FB56B', svg: scarfSvg('dot', '#7FB56B', 'dot') },
    { id: 'plaid', label: '粉色格纹', base: '#FF9AA2', svg: scarfSvg('plaid', '#FF9AA2', 'plaid') },
    { id: 'star', label: '黄色星星', base: '#FFC24B', svg: scarfSvg('star', '#FFC24B', 'star') },
    { id: 'solid', label: '紫色纯色', base: '#A98BE0', svg: scarfSvg('solid', '#A98BE0', 'rib') }
  ];

  /* ---------- 气球（viewBox 0 0 200 400，绳子末端落在右手） ---------- */
  var BALLOONS = [
    { id: 'none', label: '不拿' },
    { id: 'red', label: '红色', color: '#FF6F61' },
    { id: 'orange', label: '橙色', color: '#FF9E4A' },
    { id: 'yellow', label: '黄色', color: '#FFDF6B' },
    { id: 'green', label: '绿色', color: '#8CCB6B' },
    { id: 'blue', label: '蓝色', color: '#6FA8E8' },
    { id: 'purple', label: '紫色', color: '#A98BE0' },
    { id: 'pink', label: '粉色', color: '#FF9AA2' }
  ];
  var BALLOON_BODY = 'M120,16 C166,16 192,52 192,96 C192,138 166,172 120,186 C74,172 48,138 48,96 C48,52 74,16 120,16 Z';
  function balloonSvg(b, short) {
    var string = short ? 'M120,197 Q114,226 102,250' : 'M120,197 C126,248 96,300 84,367';
    return '<path d="' + string + '" stroke="#B9A898" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M111,183 L129,183 L120,199 Z" fill="' + dark(b.color, .22) + '"/>' +
      '<path d="' + BALLOON_BODY + '" fill="url(#dg-b-' + b.id + ')"/>' +
      '<ellipse cx="94" cy="62" rx="13" ry="25" fill="#fff" opacity=".55" transform="rotate(-28 94 62)"/>' +
      '<circle cx="80" cy="104" r="5" fill="#fff" opacity=".35"/>';
  }
  function balloonIcon(b) {
    return '<g transform="translate(-16,-2) scale(.8)">' + balloonSvg(b, true) + '</g>';
  }

  /* ---------- 衣服（viewBox 0 0 561 722，与身体图同一坐标系，直接盖在身上） ---------- */
  /* 下面几组点是照着 buddy.png 的轮廓量出来的：袖子外沿、身体侧边、无袖马甲的袖窿 */
  var SIL_L = [[83,282],[81,290],[75,300],[67,310],[60,320],[53,330],[45,340],[39,350],[33,360],[27,370],[22,380],[17,390],[12,400],[9,410],[6,420],[3,430],[1,440],[1,450],[0,460],[1,470]];
  var SIDE_L = [[52,472],[52,520],[54,530],[57,540],[60,550],[65,560],[70,570],[75,580],[80,592]];
  var COAT_SIDE_L = [[52,472],[52,520],[54,530],[57,540],[60,550],[65,560],[70,570],[75,580],[79,596],[78,614]];
  var VEST_L = [[96,292],[74,314],[62,346],[56,380],[54,420],[54,470],[53,520],[54,530],[57,540],[60,550],[65,560],[70,570],[75,580],[80,592]];
  var PUFFER_L = [[96,292],[74,314],[62,346],[56,380],[54,420],[54,470],[53,520],[54,530],[57,540],[60,550],[66,563],[73,576]];
  var SEAM = 'M104,326 Q72,382 54,470 M457,326 Q489,382 507,470';
  function P(list) { return list.map(function (p) { return p[0] + ',' + p[1]; }).join(' '); }
  function outline(left) {                /* 左侧轮廓点（自上而下）镜像成右侧，再把领口收成一条弧 */
    var right = left.map(function (p) { return [561 - p[0], p[1]]; }).reverse();
    return 'M' + P(left) + ' L' + P(right) + ' Q280,314 ' + left[0][0] + ',' + left[0][1] + ' Z';
  }
  function fur(x1, y1, x2, y2, n, r) {   /* 一排绒球：毛领、门襟、下摆、袖口都用它 */
    var s = '', i, t, x, y;
    for (i = 0; i <= n; i++) {
      t = i / n; x = x1 + (x2 - x1) * t; y = y1 + (y2 - y1) * t;
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="#F8F0E0"/>';
    }
    for (i = 0; i < n; i++) {
      t = (i + 0.5) / n; x = x1 + (x2 - x1) * t; y = y1 + (y2 - y1) * t;
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r * 0.5).toFixed(1) + '" fill="#fff" opacity=".75"/>';
    }
    return s;
  }
  function furQ(x0, y0, cx, cy, x1, y1, n, r) {   /* 沿着领口的弧线排一圈绒球 */
    var s = '', i, t, x, y;
    for (i = 0; i <= n; i++) {
      t = i / n;
      x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="#F8F0E0"/>';
    }
    for (i = 0; i < n; i++) {
      t = (i + 0.5) / n;
      x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (r * 0.5).toFixed(1) + '" fill="#fff" opacity=".75"/>';
    }
    return s;
  }
  /* ---------- 鞋子（viewBox 0 0 561 722，画在两只脚上；衣服下摆会盖住靴筒） ---------- */
  var SHOE_LOW = 'M84,674 Q84,652 106,650 L220,650 Q242,652 242,674 L242,700 Q242,722 220,722 L106,722 Q84,722 84,700 Z';
  var SHOE_TALL = 'M83,632 Q83,610 106,608 L219,608 Q243,610 243,632 L243,700 Q243,722 221,722 L105,722 Q83,722 83,700 Z';
  function shoePair(left) {               /* 左脚一只，右脚是它的镜像 */
    return '<g>' + left + '</g><g transform="translate(561,0) scale(-1,1)">' + left + '</g>';
  }
  function shoeItem(id, label, left) {    /* icon 只画一只，选项图标里看得更清楚 */
    return { id: id, label: label, svg: shoePair(left), icon: left };
  }
  var SHOES = [
    { id: 'none', label: '不穿' },
    shoeItem('sneaker', '白球鞋',
      '<path d="' + SHOE_LOW + '" fill="#FFFFFF" stroke="#D9D2C6" stroke-width="3"/>' +
      '<path d="M86,708 H240" stroke="#E4DED2" stroke-width="7"/>' +
      '<path d="M150,664 h42 M150,676 h42 M150,688 h42" stroke="#D9D2C6" stroke-width="3" stroke-linecap="round"/>'),
    shoeItem('boot', '棕色短靴',
      '<path d="' + SHOE_TALL + '" fill="#7A4A2A" stroke="#5A3418" stroke-width="3"/>' +
      '<path d="M86,708 H240" stroke="#4A2C17" stroke-width="7"/>' +
      '<path d="M86,628 H240" stroke="#9A6A44" stroke-width="6"/>'),
    shoeItem('red', '小红皮鞋',
      '<path d="' + SHOE_LOW + '" fill="#E84B4B" stroke="#B92F2F" stroke-width="3"/>' +
      '<path d="M86,676 H238" stroke="#B92F2F" stroke-width="7"/>' +
      '<circle cx="163" cy="676" r="8" fill="#FFD23F" stroke="#C99A4E" stroke-width="2"/>' +
      '<path d="M86,708 H240" stroke="#7A2B2B" stroke-width="7"/>' +
      '<path d="M104,662 Q128,655 152,657" stroke="#fff" stroke-opacity=".55" stroke-width="6" stroke-linecap="round" fill="none"/>'),
    shoeItem('snow', '奶油雪地靴',
      '<path d="' + SHOE_TALL + '" fill="#F6EBD8" stroke="#E0D0B4" stroke-width="3"/>' +
      '<path d="M86,708 H240" stroke="#C9A77C" stroke-width="7"/>' +
      fur(90, 612, 236, 612, 6, 11)),
    shoeItem('canvas', '绿色帆布鞋',
      '<path d="' + SHOE_LOW + '" fill="#7FB56B" stroke="#5E8F4E" stroke-width="3"/>' +
      '<path d="M84,700 Q84,672 106,670 L122,670 L122,722 L106,722 Q84,722 84,700 Z" fill="#FFFDF7"/>' +
      '<path d="M86,708 H240" stroke="#FFFDF7" stroke-width="8"/>' +
      '<path d="M150,664 h42 M150,676 h42 M150,688 h42" stroke="#FFFDF7" stroke-width="3" stroke-linecap="round"/>'),
    shoeItem('rain', '黄色雨靴',
      '<path d="' + SHOE_TALL + '" fill="#FFD23F" stroke="#E0A81E" stroke-width="3"/>' +
      '<path d="M85,634 Q85,614 106,612 L219,612 Q241,614 241,634" fill="none" stroke="#E0A81E" stroke-width="5"/>' +
      '<path d="M86,708 H240" stroke="#C98A1A" stroke-width="8"/>' +
      '<path d="M104,640 V690" stroke="#fff" stroke-opacity=".55" stroke-width="7" stroke-linecap="round"/>')
  ];
  function fleeceSvg() {                  /* 黄色抓绒外套 */
    var d = outline(SIL_L.concat(SIDE_L));
    return '<path d="' + d + '" fill="url(#dg-c-fleece)" stroke="#F3D894" stroke-width="7" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="url(#dg-shade)"/>' +
      '<path d="' + SEAM + '" stroke="#D9B566" stroke-opacity=".5" stroke-width="3" fill="none"/>' +
      '<path d="M80,578 H481 M2,458 H52 M509,458 H559" stroke="#D9B566" stroke-opacity=".6" stroke-width="3" fill="none"/>' +
      '<path d="M280,300 V592" stroke="#D9B566" stroke-width="4" fill="none"/>' +
      '<rect x="273" y="320" width="14" height="22" rx="6" fill="#C99A4E"/>' +
      '<path d="M150,480 h70 a10,10 0 0 1 10,10 v42 a10,10 0 0 1 -10,10 h-70 a10,10 0 0 1 -10,-10 v-42 a10,10 0 0 1 10,-10 Z M341,480 h70 a10,10 0 0 1 10,10 v42 a10,10 0 0 1 -10,10 h-70 a10,10 0 0 1 -10,-10 v-42 a10,10 0 0 1 10,-10 Z" fill="none" stroke="#D9B566" stroke-opacity=".7" stroke-width="3"/>' +
      '<path d="M83,282 Q280,314 478,282" stroke="#FFF8E0" stroke-width="10" fill="none" stroke-linecap="round"/>';
  }
  function trenchSvg() {                  /* 卡其风衣 + 白色高领 */
    var d = outline(SIL_L.concat(COAT_SIDE_L));
    return '<path d="' + d + '" fill="url(#dg-c-trench)" stroke="#B48E66" stroke-width="7" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="url(#dg-shade)"/>' +
      '<path d="' + SEAM + '" stroke="#A67F58" stroke-opacity=".5" stroke-width="3" fill="none"/>' +
      '<path d="M222,296 L338,296 L330,614 L230,614 Z" fill="#FBF7EE"/>' +
      '<path d="M240,300 V612 M260,300 V612 M280,300 V612 M300,300 V612 M320,300 V612" stroke="#E3DCCB" stroke-width="2" fill="none"/>' +
      '<path d="M88,268 Q280,304 473,268 L470,300 Q280,336 91,300 Z" fill="#FBF7EE" stroke="#E3DCCB" stroke-width="2"/>' +
      '<path d="M222,300 L150,336 L198,424 L234,476 Z M338,300 L410,336 L362,424 L326,476 Z" fill="#D8B48C" stroke="#A67F58" stroke-width="3" stroke-linejoin="round"/>' +
      '<circle cx="172" cy="486" r="9" fill="#7A5636"/><circle cx="186" cy="546" r="9" fill="#7A5636"/>' +
      '<circle cx="388" cy="486" r="9" fill="#7A5636"/><circle cx="374" cy="546" r="9" fill="#7A5636"/>' +
      '<path d="M5,438 H50 M511,438 H556" stroke="#A67F58" stroke-width="9"/>';
  }
  function pufferSvg() {                  /* 奶油羽绒马甲，光着胳膊和脚 */
    var d = outline(PUFFER_L);
    return '<path d="' + d + '" fill="url(#dg-c-puffer)" stroke="#EFE2C6" stroke-width="12" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="url(#dg-shade)"/>' +
      '<path d="M70,352 Q280,374 491,352 M58,402 Q280,426 503,402 M56,452 Q280,476 505,452 M56,502 Q280,526 505,502 M60,548 Q280,570 501,548" stroke="#CDB88F" stroke-opacity=".7" stroke-width="3" fill="none"/>' +
      '<path d="M280,306 V576" stroke="#CDB88F" stroke-width="4" fill="none"/>' +
      '<rect x="273" y="322" width="14" height="20" rx="6" fill="#B79E6E"/>' +
      '<path d="M150,468 l42,46 M411,468 l-42,46" stroke="#CDB88F" stroke-width="4" stroke-linecap="round" fill="none"/>' +
      '<path d="M96,292 Q280,314 465,292" stroke="#FFFBF0" stroke-width="10" fill="none" stroke-linecap="round"/>';
  }
  function ginghamCoatSvg() {             /* 红白格毛领外套 */
    var d = outline(SIL_L.concat(SIDE_L));
    return '<path d="' + d + '" fill="url(#dg-gingham)" stroke="#C7382F" stroke-width="7" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="url(#dg-shade)"/>' +
      '<rect x="262" y="296" width="36" height="270" fill="#F8F0E0"/>' +
      furQ(84,286, 280,320, 477,286, 24, 12) +
      fur(280,306, 280,572, 20, 13) +
      fur(84,584, 477,584, 24, 12) +
      fur(6,462, 50,462, 3, 12) + fur(511,462, 555,462, 3, 12);
  }
  var CLOTHES = [
    { id: 'none', label: '不穿' },
    { id: 'fleece', label: '抓绒外套', base: '#FBE7A8', svg: fleeceSvg() },
    { id: 'trench', label: '卡其风衣', base: '#C9A27C', svg: trenchSvg() },
    { id: 'puffer', label: '羽绒马甲', base: '#F4E9D2', svg: pufferSvg() },
    { id: 'gingham', label: '红格毛领外套', base: '#D8433B', svg: ginghamCoatSvg() }
  ];

  /* ---------- 墨镜（viewBox 0 0 561 300，镜片正好盖住两只眼睛） ---------- */
  function starPts(cx, cy, r) {
    var pts = '';
    for (var i = 0; i < 10; i++) {
      var a = (-90 + i * 36) * Math.PI / 180, rr = i % 2 ? r * 0.48 : r;
      pts += (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1) + ' ';
    }
    return pts;
  }
  var HEART = 'M0,-16 C-20,-46 -58,-34 -54,0 C-50,30 -14,48 0,62 C14,48 50,30 54,0 C58,-34 20,-46 0,-16 Z';
  var AVIATOR = 'M122,120 Q176,100 230,120 Q234,172 196,196 Q148,206 128,170 Q116,142 122,120 Z';
  var GLASSES = [
    { id: 'none', label: '不戴' },
    { id: 'round', label: '圆框墨镜', svg:
      '<g fill="#2B2B33" fill-opacity=".9" stroke="#1E1E26" stroke-width="8"><circle cx="176" cy="140" r="50"/><circle cx="394" cy="140" r="50"/></g>' +
      '<path d="M226,128 Q285,104 344,128" stroke="#1E1E26" stroke-width="8" fill="none"/>' +
      '<path d="M126,134 L106,128 M444,134 L464,128" stroke="#1E1E26" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M146,116 Q160,100 184,100 M364,116 Q378,100 402,100" stroke="#fff" stroke-opacity=".6" stroke-width="7" stroke-linecap="round" fill="none"/>' },
    { id: 'aviator', label: '飞行员墨镜', svg:
      '<g fill="#33423A" fill-opacity=".86" stroke="#D4AF37" stroke-width="5">' +
      '<path d="' + AVIATOR + '"/><path d="' + AVIATOR + '" transform="translate(218,0)"/></g>' +
      '<path d="M230,122 Q285,108 340,122 M232,138 Q285,128 338,138" stroke="#D4AF37" stroke-width="5" fill="none"/>' +
      '<path d="M122,124 L106,120 M448,124 L464,120" stroke="#D4AF37" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M140,134 Q152,120 176,118 M358,134 Q370,120 394,118" stroke="#fff" stroke-opacity=".5" stroke-width="6" stroke-linecap="round" fill="none"/>' },
    { id: 'heart', label: '爱心墨镜', svg:
      '<g fill="#FF5C7A" fill-opacity=".92" stroke="#D93A5C" stroke-width="5">' +
      '<path d="' + HEART + '" transform="translate(176,132)"/><path d="' + HEART + '" transform="translate(394,132)"/></g>' +
      '<path d="M230,126 Q285,110 340,126" stroke="#D93A5C" stroke-width="6" fill="none"/>' +
      '<path d="M140,120 Q150,104 168,104 M358,120 Q368,104 386,104" stroke="#fff" stroke-opacity=".65" stroke-width="6" stroke-linecap="round" fill="none"/>' },
    { id: 'star', label: '星星墨镜', svg:
      '<g fill="#5B46B8" fill-opacity=".9" stroke="#FFD23F" stroke-width="6" stroke-linejoin="round">' +
      '<polygon points="' + starPts(176,144,56) + '"/><polygon points="' + starPts(394,144,56) + '"/></g>' +
      '<path d="M232,130 Q285,112 338,130" stroke="#FFD23F" stroke-width="6" fill="none"/>' +
      '<path d="M160,128 l10,-14 M378,128 l10,-14" stroke="#fff" stroke-opacity=".6" stroke-width="6" stroke-linecap="round"/>' }
  ];

  /* ---------- 预置的 6 只伙伴，让合照一开始就有内容 ---------- */
  var PRESETS = [
    { id: 'p1', name: '布丁', color: 'yellow', clothes: 'fleece', shoes: 'sneaker', hat: 'straw', scarf: 'stripe', balloon: 'red', side: 'right' },
    { id: 'p2', name: '汤圆', color: 'cream', clothes: 'trench', shoes: 'boot', hat: 'crown', scarf: 'knit', glasses: 'aviator', balloon: 'none', side: 'left' },
    { id: 'p3', name: '栗子', color: 'orange', clothes: 'puffer', shoes: 'snow', hat: 'knitgreen', scarf: 'cream', balloon: 'yellow', side: 'right' },
    { id: 'p4', name: '奶盖', color: 'pink', clothes: 'gingham', shoes: 'red', hat: 'bow', scarf: 'solid', balloon: 'pink', side: 'left' },
    { id: 'p5', name: '团子', color: 'green', clothes: 'none', shoes: 'canvas', hat: 'pompom', scarf: 'none', glasses: 'round', balloon: 'blue', side: 'right' },
    { id: 'p6', name: '豆包', color: 'blue', clothes: 'fleece', shoes: 'rain', hat: 'party', scarf: 'plaid', glasses: 'star', balloon: 'none', side: 'left' }
  ];

  /* ---------- 小工具 ---------- */
  function find(list, id) {
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) return list[i]; }
    return null;
  }
  function has(list, id) { return !!find(list, id); }
  function svg(vb, inner, cls, style) {
    return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="' + vb + '" aria-hidden="true"' +
      (style ? ' style="' + style + '"' : '') + '>' + inner + '</svg>';
  }
  function cleanName(v) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  }
  function newId() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function pick(list, not) {
    for (var i = 0; i < 8; i++) {
      var v = list[Math.floor(Math.random() * list.length)];
      if (v !== not) return v;
    }
    return list[0];
  }
  function jitter(seed) { /* -1 ~ 1 的确定性抖动，合照每次重排都保持一致 */
    var x = Math.sin(seed * 12.9898) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  }

  /* 把任意来源（本地存储 / 分享链接）的数据收敛成合法配置 */
  function clean(cfg) {
    if (!cfg || typeof cfg !== 'object') return null;
    var out = {
      id: String(cfg.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || newId(),
      name: cleanName(cfg.name) || '无名小团',
      color: has(COLORS, cfg.color) ? cfg.color : 'yellow',
      clothes: has(CLOTHES, cfg.clothes) ? cfg.clothes : 'none',
      shoes: has(SHOES, cfg.shoes) ? cfg.shoes : 'none',
      hat: has(HATS, cfg.hat) ? cfg.hat : 'none',
      scarf: has(SCARVES, cfg.scarf) ? cfg.scarf : 'none',
      glasses: has(GLASSES, cfg.glasses) ? cfg.glasses : 'none',
      balloon: has(BALLOONS, cfg.balloon) ? cfg.balloon : 'none',
      side: cfg.side === 'left' ? 'left' : 'right',
      guest: !!cfg.guest
    };
    return out;
  }

  /* ---------- 状态 ---------- */
  var state = { name: '布丁', color: 'yellow', clothes: 'none', shoes: 'none', hat: 'none', scarf: 'none', glasses: 'none', balloon: 'none', side: 'right' };
  var mine = loadMine();
  var clearArmed = false;

  var els = {
    stage: document.querySelector('[data-dress-stage]'),
    plate: document.querySelector('[data-dress-plate]'),
    name: document.querySelector('[data-dress-name]'),
    nameRandom: document.querySelector('[data-dress-name-random]'),
    color: document.querySelector('[data-dress-group="color"]'),
    clothes: document.querySelector('[data-dress-group="clothes"]'),
    shoes: document.querySelector('[data-dress-group="shoes"]'),
    glasses: document.querySelector('[data-dress-group="glasses"]'),
    hat: document.querySelector('[data-dress-group="hat"]'),
    scarf: document.querySelector('[data-dress-group="scarf"]'),
    balloon: document.querySelector('[data-dress-group="balloon"]'),
    join: document.querySelector('[data-dress-join]'),
    random: document.querySelector('[data-dress-random]'),
    reset: document.querySelector('[data-dress-reset]'),
    status: document.querySelector('[data-dress-status]'),
    poster: document.querySelector('[data-poster]'),
    posterName: document.querySelector('[data-poster-name]'),
    photo: document.querySelector('[data-group-photo]'),
    count: document.querySelector('[data-group-count]'),
    share: document.querySelector('[data-dress-share]'),
    clear: document.querySelector('[data-dress-clear]'),
    link: document.querySelector('[data-dress-link]')
  };

  function loadMine() {
    var out = [];
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (Object.prototype.toString.call(arr) === '[object Array]') {
        for (var i = 0; i < arr.length && out.length < MAX_MINE; i++) {
          var c = clean(arr[i]);
          if (c) out.push(c);
        }
      }
    } catch (e) { out = []; }
    return out;
  }
  function saveMine() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(mine)); return true; }
    catch (e) { return false; }
  }

  /* ---------- 画一只小团子 ---------- */
  function createBuddy(cfg, noBalloon) {
    var el = document.createElement('div');
    el.className = 'buddy' + (cfg.side === 'left' ? ' is-left' : '');
    var color = find(COLORS, cfg.color);
    el.style.setProperty('--buddy-filter', color ? color.filter : 'none');
    var hat = find(HATS, cfg.hat), sc = find(SCARVES, cfg.scarf), bl = find(BALLOONS, cfg.balloon);
    var cl = find(CLOTHES, cfg.clothes), gl = find(GLASSES, cfg.glasses), sh = find(SHOES, cfg.shoes);
    var html = '';
    if (!noBalloon && bl && bl.color) html += svg('0 0 200 400', balloonSvg(bl), 'buddy-part buddy-balloon');
    html += '<img class="buddy-body" src="' + BODY_SRC + '" alt="" draggable="false">';
    if (sh && sh.svg) html += svg('0 0 561 722', sh.svg, 'buddy-part buddy-shoes');
    if (cl && cl.svg) html += svg('0 0 561 722', cl.svg, 'buddy-part buddy-clothes');
    if (sc && sc.svg) html += svg('0 0 240 150', sc.svg, 'buddy-part buddy-scarf');
    if (gl && gl.svg) html += svg('0 0 561 300', gl.svg, 'buddy-part buddy-glasses');
    if (hat && hat.svg) html += svg('0 0 200 120', hat.svg, 'buddy-part buddy-hat', '--hat-w:' + hat.w + '%;--hat-top:' + hat.top + '%' + (hat.x ? ';--hat-x:' + hat.x + '%' : ''));
    el.innerHTML = html;
    return el;
  }

  function createBalloon(cfg) {            /* 合照里气球单独一层，永远站在所有身体后面，不挡脸 */
    var bl = find(BALLOONS, cfg.balloon);
    var el = document.createElement('div');
    el.className = 'buddy group-buddy' + (cfg.side === 'left' ? ' is-left' : '');
    el.innerHTML = svg('0 0 200 400', balloonSvg(bl), 'buddy-part buddy-balloon');
    return el;
  }

  function renderStage() {
    if (!els.stage) return;
    var old = els.stage.querySelector('.buddy');
    var el = createBuddy(state);
    if (old) els.stage.replaceChild(el, old);
    else els.stage.insertBefore(el, els.stage.firstChild);
    if (els.plate) els.plate.textContent = state.name || '无名小团';
    renderPoster();
  }

  /* 成品海报：把当前这套造型放到一张横屏大图上 */
  function renderPoster() {
    if (!els.poster) return;
    var old = els.poster.querySelector('.buddy');
    var el = createBuddy(state);
    if (old) els.poster.replaceChild(el, old);
    else els.poster.insertBefore(el, els.poster.firstChild);
    if (els.posterName) els.posterName.textContent = state.name || '无名小团';
  }

  /* ---------- 选项按钮 ---------- */
  function buildGroup(box, list, key, iconFn) {
    if (!box) return;
    list.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'dress-opt';
      b.setAttribute('data-id', item.id);
      b.setAttribute('aria-pressed', state[key] === item.id ? 'true' : 'false');
      b.innerHTML = '<span class="ic">' + iconFn(item) + '</span><span>' + item.label + '</span>';
      b.addEventListener('click', function () {
        state[key] = item.id;
        syncPressed();
        renderStage();
      });
      box.appendChild(b);
    });
  }
  function syncPressed() {
    ['color', 'clothes', 'shoes', 'hat', 'scarf', 'glasses', 'balloon'].forEach(function (key) {
      var box = els[key];
      if (!box) return;
      box.querySelectorAll('.dress-opt').forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-id') === state[key] ? 'true' : 'false');
      });
    });
  }
  function buildOptions() {
    buildGroup(els.color, COLORS, 'color', function (item) {
      return '<span class="swatch" style="background:' + item.swatch + '"></span>';
    });
    buildGroup(els.clothes, CLOTHES, 'clothes', function (item) {
      return item.svg ? svg('10 240 541 420', item.svg) : '<span class="none">✕</span>';
    });
    buildGroup(els.shoes, SHOES, 'shoes', function (item) {
      return item.icon ? svg('76 598 178 130', item.icon) : '<span class="none">✕</span>';
    });
    buildGroup(els.glasses, GLASSES, 'glasses', function (item) {
      return item.svg ? svg('90 70 390 150', item.svg) : '<span class="none">✕</span>';
    });
    buildGroup(els.hat, HATS, 'hat', function (item) {
      return item.svg ? svg('0 0 200 120', item.svg) : '<span class="none">✕</span>';
    });
    buildGroup(els.scarf, SCARVES, 'scarf', function (item) {
      return item.svg ? svg('0 0 240 150', item.svg) : '<span class="none">✕</span>';
    });
    buildGroup(els.balloon, BALLOONS, 'balloon', function (item) {
      return item.color ? svg('0 0 160 200', balloonIcon(item)) : '<span class="none">✕</span>';
    });
  }

  /* ---------- 大合照 ---------- */
  /* 合照永远是横屏大图：人少排得疏，人多排成 4 排 */
  var LAYOUT = [
    { aspect: '16 / 9', w: 19, foot0: 88, foot1: 88 },    /* 1 排，最多 6 只 */
    { aspect: '3 / 2', w: 16, foot0: 58, foot1: 95 },      /* 2 排，最多 12 只 */
    { aspect: '16 / 10', w: 14, foot0: 52, foot1: 95 },    /* 3 排，最多 18 只 */
    { aspect: '16 / 11', w: 11, foot0: 50, foot1: 95 }     /* 4 排，最多 30 只 */
  ];
  function rowPlan(n) {
    if (n <= 6) return 1;
    if (n <= 12) return 2;
    if (n <= 18) return 3;
    return 4;
  }
  function renderGroup(highlightId) {
    if (!els.photo) return;
    var items = PRESETS.concat(mine);
    var n = items.length;
    var rows = rowPlan(n);
    var L = LAYOUT[rows - 1];
    els.photo.style.aspectRatio = L.aspect;
    els.photo.textContent = '';
    var labels = document.createElement('div');
    labels.className = 'group-labels';
    var base = Math.floor(n / rows), extra = n % rows;
    var idx = 0;
    for (var r = 0; r < rows; r++) {
      var count = base + (r >= rows - extra ? 1 : 0);
      var depth = rows === 1 ? 1 : r / (rows - 1);
      var scale = 0.82 + 0.18 * depth;
      var footY = L.foot0 + (L.foot1 - L.foot0) * depth;
      var w = L.w * scale;
      var step = 88 / count;
      for (var k = 0; k < count; k++) {
        var cfg = items[idx];
        var seed = idx + 1;
        var jx = jitter(seed * 7 + 3) * 1.1;
        var jy = jitter(seed * 13 + 5) * 1.0;
        var rot = jitter(seed * 29 + 11) * 3;
        var x = 6 + step * (k + 0.5) - w / 2 + jx;
        var el = createBuddy(cfg, true);
        el.classList.add('group-buddy');
        el.style.width = w + '%';
        el.style.left = x + '%';
        el.style.top = (footY + jy) + '%';
        el.style.transform = 'translateY(-100%) rotate(' + rot.toFixed(2) + 'deg)';
        el.style.zIndex = String(10 + r);
        var tag = document.createElement('span');
        tag.className = 'group-tag' + (mine.indexOf(cfg) >= 0 ? ' is-mine' : '');
        tag.textContent = cfg.name;
        tag.style.left = (x + w / 2) + '%';
        tag.style.top = (footY + jy - 0.4) + '%';
        tag.style.zIndex = String(60 + r);
        if (cfg.id === highlightId) { el.classList.add('is-new'); tag.classList.add('is-new'); }
        if (find(BALLOONS, cfg.balloon) && find(BALLOONS, cfg.balloon).color) {
          var be = createBalloon(cfg);
          be.style.width = w + '%';
          be.style.left = x + '%';
          be.style.top = (footY + jy) + '%';
          be.style.transform = 'translateY(-100%) rotate(' + rot.toFixed(2) + 'deg)';
          be.style.zIndex = '5';
          if (cfg.id === highlightId) be.classList.add('is-new');
          els.photo.appendChild(be);
        }
        els.photo.appendChild(el);
        labels.appendChild(tag);
        idx++;
      }
    }
    els.photo.appendChild(labels);
    if (els.count) {
      els.count.textContent = '油画草地上现在站着 ' + n + ' 只小团子' +
        (mine.length ? '，其中 ' + mine.length + ' 只是你的创作。' : '，快把你的那一只也送进来。');
    }
  }
  function syncUnit() {
    if (!els.photo) return;
    els.photo.style.setProperty('--u', (els.photo.clientWidth / 100) + 'px');
  }

  /* ---------- 动作 ---------- */
  function setStatus(msg) { if (els.status) els.status.textContent = msg || ''; }

  function join() {
    if (mine.length >= MAX_MINE) {
      setStatus('合照里已经站满啦（自己最多 ' + MAX_MINE + ' 只），先清空一些再来。');
      return;
    }
    var cfg = clean({ id: newId(), name: state.name, color: state.color, clothes: state.clothes, shoes: state.shoes, hat: state.hat, scarf: state.scarf, glasses: state.glasses, balloon: state.balloon, side: state.side });
    mine.push(cfg);
    var ok = saveMine();
    renderGroup(cfg.id);
    setStatus(ok ? '「' + cfg.name + '」已经站进大合照啦！'
                 : '「' + cfg.name + '」已经站进合照，但这个浏览器不让保存，刷新后会消失。');
  }

  function randomize() {
    state.color = pick(COLORS, null).id;
    state.clothes = pick(CLOTHES, null).id;
    state.shoes = pick(SHOES, null).id;
    state.hat = pick(HATS, null).id;
    state.scarf = pick(SCARVES, null).id;
    state.glasses = pick(GLASSES, null).id;
    state.balloon = pick(BALLOONS, null).id;
    state.side = Math.random() < 0.5 ? 'left' : 'right';
    state.name = pick(NAME_POOL, state.name);
    if (els.name) els.name.value = state.name;
    syncPressed();
    renderStage();
    setStatus('');
  }

  function reset() {
    state.color = 'yellow'; state.clothes = 'none'; state.shoes = 'none'; state.hat = 'none'; state.scarf = 'none'; state.glasses = 'none'; state.balloon = 'none'; state.side = 'right';
    state.name = pick(NAME_POOL, state.name);
    if (els.name) els.name.value = state.name;
    syncPressed();
    renderStage();
    setStatus('已经恢复到刚进来的样子。');
  }

  function shareUrl(cfg) {
    var payload = { id: cfg.id, name: cfg.name, color: cfg.color, clothes: cfg.clothes, shoes: cfg.shoes, hat: cfg.hat, scarf: cfg.scarf, glasses: cfg.glasses, balloon: cfg.balloon, side: cfg.side };
    return location.href.split('#')[0] + '#c=' + encodeURIComponent(JSON.stringify(payload));
  }
  function copyText(text, done) {
    var fallback = function () {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      done(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    } else fallback();
  }
  function share() {
    var cfg = mine.length ? mine[mine.length - 1]
      : clean({ id: newId(), name: state.name, color: state.color, clothes: state.clothes, shoes: state.shoes, hat: state.hat, scarf: state.scarf, glasses: state.glasses, balloon: state.balloon, side: state.side });
    var url = shareUrl(cfg);
    if (els.link) { els.link.hidden = false; els.link.value = url; }
    copyText(url, function (ok) {
      setStatus(ok ? '链接已经复制，发给别人就能让「' + cfg.name + '」出现在对方的合照里。'
                   : '链接已经生成在下面，手动复制一下就好。');
    });
  }

  function importFromHash() {
    var m = /[#&]c=([^&]+)/.exec(location.hash || '');
    if (!m) return;
    var cfg = null;
    try { cfg = clean(JSON.parse(decodeURIComponent(m[1]))); } catch (e) { cfg = null; }
    if (!cfg) return;
    for (var i = 0; i < mine.length; i++) { if (mine[i].id === cfg.id) return; }
    if (mine.length >= MAX_MINE) { setStatus('合照已经站满啦。'); return; }
    cfg.guest = true;
    mine.push(cfg);
    saveMine();
    renderGroup(cfg.id);
    setStatus('有人把「' + cfg.name + '」分享给你，它已经站进大合照。');
  }

  function clearMine() {
    if (!mine.length) { setStatus('合照里还没有你的创作。'); return; }
    if (!clearArmed) {
      clearArmed = true;
      if (els.clear) els.clear.textContent = '再点一次确认清空';
      setStatus('清空后不能恢复，再点一次确认。');
      window.setTimeout(function () {
        clearArmed = false;
        if (els.clear) els.clear.textContent = '清空我的创作';
      }, 3500);
      return;
    }
    clearArmed = false;
    mine = [];
    saveMine();
    renderGroup();
    if (els.clear) els.clear.textContent = '清空我的创作';
    if (els.link) els.link.hidden = true;
    setStatus('已经清空了你的创作。');
  }

  /* ---------- 启动 ---------- */
  if (!els.stage) return;
  injectDefs();
  buildOptions();
  if (els.name) {
    els.name.value = state.name;
    els.name.addEventListener('input', function () {
      state.name = cleanName(els.name.value);
      if (els.plate) els.plate.textContent = state.name || '无名小团';
    });
  }
  if (els.nameRandom) els.nameRandom.addEventListener('click', function () {
    state.name = pick(NAME_POOL, state.name);
    if (els.name) els.name.value = state.name;
    renderStage();
  });
  if (els.join) els.join.addEventListener('click', join);
  if (els.random) els.random.addEventListener('click', randomize);
  if (els.reset) els.reset.addEventListener('click', reset);
  if (els.share) els.share.addEventListener('click', share);
  if (els.clear) els.clear.addEventListener('click', clearMine);
  window.addEventListener('hashchange', importFromHash);

  renderStage();
  renderGroup();
  syncUnit();
  if (window.ResizeObserver && els.photo) {
    new ResizeObserver(syncUnit).observe(els.photo);
  } else {
    window.addEventListener('resize', syncUnit);
  }
  importFromHash();
})();
