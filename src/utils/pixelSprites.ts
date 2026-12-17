function renderMatrixToPng(
  matrix: string[],
  palette: Record<string, string>,
  scale = 4
): { src: string; width: number; height: number } {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 1;
  const width = cols * scale;
  const height = rows * scale;

  if (typeof document === 'undefined') {
    return { src: '', width, height };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { src: '', width, height };
  }

  ctx.clearRect(0, 0, width, height);
  for (let y = 0; y < rows; y++) {
    const row = matrix[y];
    for (let x = 0; x < cols; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }

  return {
    src: canvas.toDataURL('image/png'),
    width,
    height,
  };
}

export function createOverseerGlyphSprite() {
  const matrix = [
    '................',
    '.......cc.......',
    '......cCCc......',
    '....ccCCCCcc....',
    '...cCC....CCc...',
    '..cC...CC...Cc..',
    '..cC..CWWC..Cc..',
    '.cC..CWWWWC..Cc.',
    '.cC..CWWWWC..Cc.',
    '..cC..CWWC..Cc..',
    '..cC...CC...Cc..',
    '...cCC....CCc...',
    '....ccCCCCcc....',
    '......cCCc......',
    '.......cc.......',
    '................',
  ];
  return renderMatrixToPng(matrix, {
    c: '#0891B2',
    C: '#22D3EE',
    W: '#ECFEFF',
  }, 4);
}

export function createIteratorMarkSprite() {
  const matrix = [
    '................',
    '....gggggggg....',
    '...gGGGGGGGGg...',
    '..gGG......GGg..',
    '..gG..gggg..Gg..',
    '..gG.gGGGGg.Gg..',
    '..gG.gG..Gg.Gg..',
    '..gG.gGGGGg.Gg..',
    '..gG..gggg..Gg..',
    '..gGG......GGg..',
    '...gGGGGGGGGg...',
    '....gggggggg....',
    '.......gg.......',
    '......gGGg......',
    '.......gg.......',
    '................',
  ];
  return renderMatrixToPng(matrix, {
    g: '#0E7490',
    G: '#67E8F9',
  }, 4);
}

export function createMossboundPortraitSprite() {
  const matrix = [
    '................',
    '....oo....oo....',
    '...oOOo..oOOo...',
    '...oOOooooOOo...',
    '..oOOOOOOOOOOo..',
    '..oOOBOOOOOBOo..',
    '..oOOBOOOOOBOo..',
    '..oOOOOOOOOOOo..',
    '...oOmmmmmmOo...',
    '..oOmmMMMMmmOo..',
    '..oOmMMMMMMmOo..',
    '...oOmMMMMmOo...',
    '...oOOmmmmOOo...',
    '....oOOOOOOo....',
    '.....oooooo.....',
    '................',
  ];
  return renderMatrixToPng(matrix, {
    o: '#2F3E33',
    O: '#E5EBD9',
    B: '#0F172A',
    m: '#5F8D61',
    M: '#84B87E',
  }, 4);
}

export function createSporePearlSprite() {
  const matrix = [
    '................',
    '................',
    '.....aaaaaa.....',
    '...aaAAAAAAaa...',
    '..aAAWWWWWAAAa..',
    '..aAWWAAAAWAAa..',
    '.aAAWAAAAAAWAAa.',
    '.aAAWAAAAAAWAAa.',
    '.aAAAAAAAAAAAAa.',
    '.aAAAmmmmmmAAAa.',
    '..aAAmmmmmmAAa..',
    '..aAAAmmmmAAAa..',
    '...aaAAAAAAaa...',
    '.....aaaaaa.....',
    '................',
    '................',
  ];
  return renderMatrixToPng(matrix, {
    a: '#92400E',
    A: '#F59E0B',
    W: '#FEF3C7',
    m: '#65A30D',
  }, 4);
}

export function createKarmaHaloSprite() {
  const matrix = [
    '................',
    '.....cccccc.....',
    '...ccCCCCCCcc...',
    '..cCC......CCc..',
    '.cC....WW....Cc.',
    '.cC...WCCW...Cc.',
    'cC...WC..CW...Cc',
    'cC..WCCCCCCW..Cc',
    'cC..WCCCCCCW..Cc',
    'cC...WC..CW...Cc',
    '.cC...WCCW...Cc.',
    '.cC....WW....Cc.',
    '..cCC......CCc..',
    '...ccCCCCCCcc...',
    '.....cccccc.....',
    '................',
  ];
  return renderMatrixToPng(matrix, {
    c: '#0891B2',
    C: '#22D3EE',
    W: '#F8FAFC',
  }, 4);
}

export function createPawAlertGlyphSprite() {
  const matrix = [
    '................',
    '....aa....aa....',
    '...aAAa..aAAa...',
    '....aa....aa....',
    '.aa..........aa.',
    'aAAa..aaaa..aAAa',
    '.aa..aAAAAa..aa.',
    '....aAAAAAAa....',
    '...aAAWWWWAAa...',
    '...aAAWWWWAAa...',
    '....aAAAAAAa....',
    '.....aAAAAa.....',
    '......aaaa......',
    '................',
    '................',
    '................',
  ];
  return renderMatrixToPng(matrix, {
    a: '#B45309',
    A: '#F59E0B',
    W: '#FEF3C7',
  }, 4);
}

export function createWandererEmblemSprite() {
  const matrix = [
    '................',
    '...oo......oo...',
    '..oOOo....oOOo..',
    '..oOOooooooOOo..',
    '.oOOOOOOOOOOOOo.',
    '.oOOBOOOOOOBOOo.',
    '.oOOBOOOOOOBOOo.',
    '.oOOOOOOOOOOOOo.',
    '..oOOccccccOOo..',
    '.oOOcCCCCCCcOOo.',
    '.oOOcCWWWWCcOOo.',
    '..oOOcCCCCcOOo..',
    '..oOOOccccOOOo..',
    '...oOOOOOOOOo...',
    '....oooooooo....',
    '................',
  ];
  return renderMatrixToPng(matrix, {
    o: '#1E293B',
    O: '#E2E8F0',
    B: '#020617',
    c: '#0891B2',
    C: '#22D3EE',
    W: '#ECFEFF',
  }, 4);
}
