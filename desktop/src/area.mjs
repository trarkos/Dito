/** Converte a marcação (em pontos da tela) para os pixels da imagem, mesmo com escala de 125% ou 150%. */
export const toPixels = (area, screen, image) => {
  const sx = image.width / screen.width;
  const sy = image.height / screen.height;
  const x = Math.max(0, Math.floor(area.x * sx));
  const y = Math.max(0, Math.floor(area.y * sy));
  return {
    x, y,
    width: Math.min(image.width, Math.ceil((area.x + area.width) * sx)) - x,
    height: Math.min(image.height, Math.ceil((area.y + area.height) * sy)) - y,
  };
};

export const validArea = (area) => ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(area?.[key])) && area.width >= 10 && area.height >= 10;

/** Junta as linhas lidas em um texto só. Uma palavra partida com hífen no fim da linha é remendada. */
export const joinLines = (lines) => lines.map((line) => line.trim()).filter(Boolean).join('\n').replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2').replace(/\n/g, ' ').replace(/ {2,}/g, ' ');
