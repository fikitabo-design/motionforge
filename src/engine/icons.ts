export const ICON_NAMES = [
  'sparkles',
  'lightbulb',
  'rocket',
  'target',
  'clock',
  'wallet',
  'chart_up',
  'warning',
  'check_circle',
  'chat',
  'book',
  'brain',
  'heart',
  'star',
  'shield',
  'users',
  'zap',
  'flame',
  'arrow_right',
] as const;

type IconName = (typeof ICON_NAMES)[number];

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

function line(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>
) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
}

function drawIconShape(ctx: CanvasRenderingContext2D, name: IconName) {
  switch (name) {
    case 'sparkles':
      line(ctx, [[0, -0.42], [0, 0.42]]);
      ctx.moveTo(-0.42, 0);
      ctx.lineTo(0.42, 0);
      ctx.stroke();
      line(ctx, [[-0.24, -0.24], [0.24, 0.24]]);
      ctx.moveTo(0.24, -0.24);
      ctx.lineTo(-0.24, 0.24);
      ctx.stroke();
      circle(ctx, 0.32, -0.34, 0.07);
      ctx.fill();
      break;
    case 'lightbulb':
      circle(ctx, 0, -0.08, 0.29);
      ctx.stroke();
      line(ctx, [[-0.16, 0.18], [0.16, 0.18]]);
      ctx.moveTo(-0.12, 0.31);
      ctx.lineTo(0.12, 0.31);
      ctx.stroke();
      line(ctx, [[0, -0.48], [0, -0.39]]);
      ctx.moveTo(-0.37, -0.35);
      ctx.lineTo(-0.29, -0.27);
      ctx.moveTo(0.37, -0.35);
      ctx.lineTo(0.29, -0.27);
      ctx.stroke();
      break;
    case 'rocket':
      ctx.beginPath();
      ctx.moveTo(0.38, -0.38);
      ctx.bezierCurveTo(0.02, -0.42, -0.18, -0.22, -0.28, 0.08);
      ctx.lineTo(-0.06, 0.3);
      ctx.bezierCurveTo(0.24, 0.2, 0.44, 0, 0.38, -0.38);
      ctx.closePath();
      ctx.stroke();
      circle(ctx, 0.12, -0.12, 0.09);
      ctx.stroke();
      line(ctx, [[-0.24, 0.04], [-0.42, 0.22], [-0.14, 0.26]]);
      ctx.moveTo(-0.04, 0.24);
      ctx.lineTo(-0.22, 0.42);
      ctx.lineTo(0.08, 0.34);
      ctx.stroke();
      break;
    case 'target':
      circle(ctx, 0, 0, 0.42);
      ctx.stroke();
      circle(ctx, 0, 0, 0.25);
      ctx.stroke();
      circle(ctx, 0, 0, 0.08);
      ctx.fill();
      line(ctx, [[0.06, -0.06], [0.42, -0.42]]);
      ctx.moveTo(0.25, -0.42);
      ctx.lineTo(0.42, -0.42);
      ctx.lineTo(0.42, -0.25);
      ctx.stroke();
      break;
    case 'clock':
      circle(ctx, 0, 0, 0.42);
      ctx.stroke();
      line(ctx, [[0, 0], [0, -0.23]]);
      ctx.moveTo(0, 0);
      ctx.lineTo(0.21, 0.12);
      ctx.stroke();
      break;
    case 'wallet':
      ctx.beginPath();
      ctx.moveTo(-0.42, -0.28);
      ctx.lineTo(0.28, -0.28);
      ctx.quadraticCurveTo(0.42, -0.28, 0.42, -0.14);
      ctx.lineTo(0.42, 0.28);
      ctx.quadraticCurveTo(0.42, 0.42, 0.28, 0.42);
      ctx.lineTo(-0.42, 0.42);
      ctx.closePath();
      ctx.stroke();
      line(ctx, [[-0.42, -0.28], [-0.42, 0.42]]);
      ctx.moveTo(0.12, 0);
      ctx.lineTo(0.42, 0);
      ctx.stroke();
      circle(ctx, 0.12, 0, 0.05);
      ctx.fill();
      break;
    case 'chart_up':
      line(ctx, [[-0.42, 0.42], [-0.42, -0.42]]);
      ctx.moveTo(-0.42, 0.42);
      ctx.lineTo(0.42, 0.42);
      ctx.moveTo(-0.32, 0.18);
      ctx.lineTo(-0.08, -0.02);
      ctx.lineTo(0.12, 0.12);
      ctx.lineTo(0.36, -0.28);
      ctx.stroke();
      line(ctx, [[0.18, -0.28], [0.36, -0.28], [0.36, -0.1]]);
      ctx.stroke();
      break;
    case 'warning':
      ctx.beginPath();
      ctx.moveTo(0, -0.42);
      ctx.lineTo(0.42, 0.34);
      ctx.lineTo(-0.42, 0.34);
      ctx.closePath();
      ctx.stroke();
      line(ctx, [[0, -0.17], [0, 0.08]]);
      ctx.moveTo(0, 0.23);
      ctx.lineTo(0, 0.24);
      ctx.stroke();
      break;
    case 'check_circle':
      circle(ctx, 0, 0, 0.42);
      ctx.stroke();
      line(ctx, [[-0.22, 0], [-0.07, 0.16], [0.25, -0.17]]);
      ctx.stroke();
      break;
    case 'chat':
      ctx.beginPath();
      ctx.moveTo(-0.38, -0.32);
      ctx.quadraticCurveTo(-0.42, -0.32, -0.42, -0.18);
      ctx.lineTo(-0.42, 0.14);
      ctx.quadraticCurveTo(-0.42, 0.28, -0.28, 0.28);
      ctx.lineTo(-0.12, 0.28);
      ctx.lineTo(-0.28, 0.42);
      ctx.lineTo(0.12, 0.28);
      ctx.lineTo(0.28, 0.28);
      ctx.quadraticCurveTo(0.42, 0.28, 0.42, 0.14);
      ctx.lineTo(0.42, -0.18);
      ctx.quadraticCurveTo(0.42, -0.32, 0.28, -0.32);
      ctx.closePath();
      ctx.stroke();
      circle(ctx, -0.16, -0.02, 0.04);
      ctx.fill();
      circle(ctx, 0, -0.02, 0.04);
      ctx.fill();
      circle(ctx, 0.16, -0.02, 0.04);
      ctx.fill();
      break;
    case 'book':
      ctx.beginPath();
      ctx.moveTo(0, -0.32);
      ctx.quadraticCurveTo(-0.18, -0.42, -0.42, -0.32);
      ctx.lineTo(-0.42, 0.34);
      ctx.quadraticCurveTo(-0.18, 0.24, 0, 0.34);
      ctx.quadraticCurveTo(0.18, 0.24, 0.42, 0.34);
      ctx.lineTo(0.42, -0.32);
      ctx.quadraticCurveTo(0.18, -0.42, 0, -0.32);
      ctx.closePath();
      ctx.stroke();
      line(ctx, [[0, -0.32], [0, 0.34]]);
      ctx.stroke();
      break;
    case 'brain':
      circle(ctx, -0.24, -0.12, 0.18);
      ctx.stroke();
      circle(ctx, 0.24, -0.12, 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.35, 0.06);
      ctx.quadraticCurveTo(-0.42, 0.32, -0.12, 0.36);
      ctx.quadraticCurveTo(0, 0.42, 0, 0.18);
      ctx.quadraticCurveTo(0, 0.42, 0.12, 0.36);
      ctx.quadraticCurveTo(0.42, 0.32, 0.35, 0.06);
      ctx.stroke();
      line(ctx, [[-0.18, -0.22], [-0.02, -0.08]]);
      ctx.moveTo(0.18, -0.22);
      ctx.lineTo(0.02, -0.08);
      ctx.stroke();
      break;
    case 'heart':
      ctx.beginPath();
      ctx.moveTo(0, 0.38);
      ctx.bezierCurveTo(-0.1, 0.26, -0.42, 0.06, -0.42, -0.16);
      ctx.bezierCurveTo(-0.42, -0.38, -0.08, -0.42, 0, -0.18);
      ctx.bezierCurveTo(0.08, -0.42, 0.42, -0.38, 0.42, -0.16);
      ctx.bezierCurveTo(0.42, 0.06, 0.1, 0.26, 0, 0.38);
      ctx.closePath();
      ctx.fill();
      break;
    case 'star':
      ctx.beginPath();
      for (let index = 0; index < 10; index++) {
        const angle = -Math.PI / 2 + (index * Math.PI) / 5;
        const radius = index % 2 === 0 ? 0.42 : 0.18;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'shield':
      ctx.beginPath();
      ctx.moveTo(0, -0.42);
      ctx.quadraticCurveTo(0.22, -0.26, 0.42, -0.28);
      ctx.lineTo(0.34, 0.18);
      ctx.quadraticCurveTo(0.24, 0.34, 0, 0.42);
      ctx.quadraticCurveTo(-0.24, 0.34, -0.34, 0.18);
      ctx.lineTo(-0.42, -0.28);
      ctx.quadraticCurveTo(-0.22, -0.26, 0, -0.42);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'users':
      circle(ctx, -0.16, -0.18, 0.12);
      ctx.stroke();
      circle(ctx, 0.22, -0.12, 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-0.42, 0.34);
      ctx.quadraticCurveTo(-0.42, 0.02, -0.16, 0.02);
      ctx.quadraticCurveTo(0.1, 0.02, 0.1, 0.34);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.06, 0.34);
      ctx.quadraticCurveTo(0.06, 0.08, 0.22, 0.08);
      ctx.quadraticCurveTo(0.42, 0.08, 0.42, 0.34);
      ctx.stroke();
      break;
    case 'zap':
      ctx.beginPath();
      ctx.moveTo(0.12, -0.42);
      ctx.lineTo(-0.32, 0.08);
      ctx.lineTo(-0.04, 0.08);
      ctx.lineTo(-0.16, 0.42);
      ctx.lineTo(0.34, -0.12);
      ctx.lineTo(0.06, -0.12);
      ctx.closePath();
      ctx.fill();
      break;
    case 'flame':
      ctx.beginPath();
      ctx.moveTo(0, 0.42);
      ctx.bezierCurveTo(-0.38, 0.38, -0.42, 0.02, -0.18, -0.18);
      ctx.bezierCurveTo(-0.22, 0.08, -0.08, 0.12, 0.08, -0.42);
      ctx.bezierCurveTo(0.18, -0.12, 0.42, 0.04, 0.42, 0.22);
      ctx.bezierCurveTo(0.42, 0.34, 0.24, 0.42, 0, 0.42);
      ctx.closePath();
      ctx.fill();
      break;
    case 'arrow_right':
      line(ctx, [[-0.42, 0], [0.34, 0]]);
      ctx.moveTo(0.08, -0.26);
      ctx.lineTo(0.34, 0);
      ctx.lineTo(0.08, 0.26);
      ctx.stroke();
      break;
  }
}

export function drawIcon(
  ctx: CanvasRenderingContext2D,
  name: string,
  x: number,
  y: number,
  size: number,
  color: string,
  strokeWidth = 4
) {
  const resolvedName = ICON_NAMES.includes(name as IconName)
    ? (name as IconName)
    : 'sparkles';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth / Math.max(1, size);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawIconShape(ctx, resolvedName);
  ctx.restore();
}
