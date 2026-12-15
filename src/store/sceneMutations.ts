import {
  validateSceneSpec,
  type EditableParam,
  type SceneElement,
  type SceneSpec,
} from '../schema/sceneSpec';

function updateElementById(
  elements: SceneElement[],
  targetId: string,
  updater: (el: SceneElement) => SceneElement
): SceneElement[] {
  return elements.map((el) => {
    if (el.id === targetId) {
      return updater(el);
    }
    if (el.type === 'group') {
      return {
        ...el,
        children: updateElementById(el.children, targetId, updater),
      };
    }
    return el;
  });
}

export function findElementById(elements: SceneElement[], targetId: string): SceneElement | undefined {
  for (const el of elements) {
    if (el.id === targetId) return el;
    if (el.type === 'group') {
      const found = findElementById(el.children, targetId);
      if (found) return found;
    }
  }
  return undefined;
}

export function readEditableParamValue(spec: SceneSpec, param: EditableParam): string | number | undefined {
  if (param.target === 'canvas') {
    if (param.path === 'durationMs') return spec.canvas.durationMs;
    if (param.path === 'fps') return spec.canvas.fps;
    if (param.path === 'background.color' && spec.canvas.background.type === 'solid') {
      return spec.canvas.background.color;
    }
    return undefined;
  }

  if (!param.elementId) return undefined;
  const el = findElementById(spec.elements, param.elementId);
  if (!el) return undefined;

  if (param.path === 'text' && el.type === 'text') return el.text;
  if (param.path === 'style.fill') return el.style?.fill;
  if (param.path === 'style.stroke') return el.style?.stroke;
  if (param.path === 'style.fontFamily') return el.style?.fontFamily;
  if (param.path === 'style.fontSize') return el.style?.fontSize;

  const animMatch = /^animations\.(\d+)\.(easing|durationMs|delayMs)$/.exec(param.path);
  if (animMatch) {
    const idx = Number(animMatch[1]);
    const field = animMatch[2] as 'easing' | 'durationMs' | 'delayMs';
    return el.animations[idx]?.[field];
  }

  return undefined;
}

/**
 * Mengubah nilai parameter pada SceneSpec secara immutable dan tervalidasi Zod.
 */
export function applyEditableParam(
  spec: SceneSpec,
  param: EditableParam,
  value: string | number
): SceneSpec {
  const next = structuredClone(spec);

  if (param.target === 'canvas') {
    if (param.path === 'durationMs') {
      const oldDur = Math.max(500, next.canvas.durationMs);
      const newDur = Math.max(500, Math.min(60000, Number(value) || oldDur));
      next.canvas.durationMs = Math.round(newDur);
    } else if (param.path === 'fps') {
      next.canvas.fps = Math.max(12, Math.min(120, Math.round(Number(value) || 30)));
    } else if (param.path === 'background.color' && next.canvas.background.type === 'solid') {
      next.canvas.background.color = String(value);
    }
  } else if (param.elementId) {
    next.elements = updateElementById(next.elements, param.elementId, (el) => {
      const copy = structuredClone(el);
      if (param.path === 'text' && copy.type === 'text') {
        copy.text = String(value);
      } else if (param.path === 'style.fill') {
        copy.style = { ...copy.style, fill: String(value) };
      } else if (param.path === 'style.stroke') {
        copy.style = { ...copy.style, stroke: String(value) };
      } else if (param.path === 'style.fontFamily') {
        copy.style = { ...copy.style, fontFamily: String(value) };
      } else if (param.path === 'style.fontSize') {
        copy.style = { ...copy.style, fontSize: Number(value) || 24 };
      } else {
        const animMatch = /^animations\.(\d+)\.(easing|durationMs|delayMs)$/.exec(param.path);
        if (animMatch) {
          const idx = Number(animMatch[1]);
          const field = animMatch[2];
          if (copy.animations[idx]) {
            if (field === 'easing') {
              copy.animations[idx].easing = String(value) as typeof copy.animations[number]['easing'];
            } else if (field === 'durationMs') {
              copy.animations[idx].durationMs = Math.max(16, Number(value) || 300);
            } else if (field === 'delayMs') {
              copy.animations[idx].delayMs = Math.max(0, Number(value) || 0);
            }
          }
        }
      }
      return copy;
    });
  }

  const validated = validateSceneSpec(next);
  return validated.success ? validated.data : spec;
}
