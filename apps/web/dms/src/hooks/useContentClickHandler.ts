'use client';

import { useEffect, useRef } from 'react';
import { buttonVariants } from '@/components/ui/button';

export interface ContentClickHandlerOptions {
  /** <a> 클릭 시 호출. href를 전달한다. */
  onLinkClick?: (href: string) => void;
  /** <img> 클릭 시 호출. src(원본 경로 우선)와 alt를 전달한다. */
  onImageClick?: (src: string, alt: string) => void;
  /** task checkbox 클릭 시 호출. checkbox index를 전달한다. */
  onCheckboxClick?: (taskIndex: number) => void | Promise<void>;
  /** Reconcile interactive image affordances when the rendered HTML is replaced. */
  contentKey?: string;
}

/**
 * dangerouslySetInnerHTML로 렌더링된 HTML 콘텐츠 안의
 * `<a>` / `<img>` 클릭을 이벤트 위임으로 가로채는 훅.
 *
 * - `<a>` 클릭 → `preventDefault` + `onLinkClick(href)`
 * - `<img>` 클릭 → `onImageClick(originalSrc, alt)`
 * - task checkbox 클릭 → `preventDefault` + `onCheckboxClick(taskIndex)`
 */
export function useContentClickHandler(
  containerRef: React.RefObject<HTMLElement | null>,
  options: ContentClickHandlerOptions,
) {
  const { onLinkClick, onImageClick, onCheckboxClick, contentKey } = options;
  const callbacks = useRef({ onLinkClick, onImageClick, onCheckboxClick });
  callbacks.current = { onLinkClick, onImageClick, onCheckboxClick };
  const hasImageAction = Boolean(onImageClick);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const imageTriggers = new Map<HTMLImageElement, HTMLElement>();
    const buttonImages = new Map<HTMLElement, HTMLImageElement>();
    const restoreImages: Array<() => void> = [];
    const lastAnchorButtons = new Map<HTMLAnchorElement, HTMLElement>();
    if (hasImageAction) {
      container.querySelectorAll('img').forEach(img => {
        const label = `${img.alt || '이미지'} 확대 보기`;
        const anchor = img.closest('a');
        if (anchor && container.contains(anchor)) {
          // Keep the link's href, role and keyboard navigation intact.
          const button = document.createElement('button');
          button.type = 'button';
          button.className = buttonVariants({ variant: 'outline', size: 'sm', className: 'mx-1 my-1' });
          button.textContent = '이미지 확대';
          button.setAttribute('aria-label', `이미지 확대: ${img.alt || '이미지'}`);
          button.setAttribute('aria-haspopup', 'dialog');
          (lastAnchorButtons.get(anchor) ?? anchor).after(button);
          lastAnchorButtons.set(anchor, button);
          imageTriggers.set(img, button);
          buttonImages.set(button, img);
          restoreImages.push(() => button.remove());
        } else {
          const names = ['tabindex', 'role', 'aria-label', 'aria-haspopup'];
          const original = names.map(name => [name, img.getAttribute(name)] as const);
          img.tabIndex = 0;
          img.setAttribute('role', 'button');
          img.setAttribute('aria-label', label);
          img.setAttribute('aria-haspopup', 'dialog');
          imageTriggers.set(img, img);
          restoreImages.push(() => original.forEach(([name, value]) => {
            if (value === null) img.removeAttribute(name);
            else img.setAttribute(name, value);
          }));
        }
      });
    }

    function openImage(img: HTMLImageElement) {
      const action = callbacks.current.onImageClick;
      if (!action) return;
      imageTriggers.get(img)?.focus({ preventScroll: true });
      action(img.getAttribute('data-original-src') || img.src, img.alt || '이미지');
    }

    function handleClick(e: MouseEvent) {
      const target = e.target as HTMLElement;

      const buttonImage = buttonImages.get(target);
      if (buttonImage) {
        e.preventDefault();
        e.stopPropagation();
        openImage(buttonImage);
        return;
      }

      // 이미지 클릭 (이미지가 <a> 안에 있을 수도 있으므로 먼저 검사)
      if (target.tagName === 'IMG' && callbacks.current.onImageClick) {
        const img = target as HTMLImageElement;
        openImage(img);
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      const checkbox = target.closest('input[type="checkbox"][data-task-index]') as HTMLInputElement | null;
      if (checkbox && callbacks.current.onCheckboxClick) {
        const rawIndex = checkbox.getAttribute('data-task-index');
        const taskIndex = rawIndex ? Number.parseInt(rawIndex, 10) : Number.NaN;
        if (!Number.isNaN(taskIndex)) {
          e.preventDefault();
          e.stopPropagation();
          void callbacks.current.onCheckboxClick(taskIndex);
          return;
        }
      }

      // 링크 클릭 (target 자체 또는 부모가 <a>)
      const anchor = target.closest('a') as HTMLAnchorElement | null;
      if (anchor && callbacks.current.onLinkClick) {
        const href = anchor.getAttribute('href');
        if (href) {
          e.preventDefault();
          callbacks.current.onLinkClick(href);
        }
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const target = e.target;
      if (!(target instanceof HTMLImageElement) || imageTriggers.get(target) !== target) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) openImage(target);
    }

    container.addEventListener('click', handleClick);
    container.addEventListener('keydown', handleKeyDown);
    return () => {
      container.removeEventListener('click', handleClick);
      container.removeEventListener('keydown', handleKeyDown);
      restoreImages.forEach(restore => restore());
    };
  }, [containerRef, contentKey, hasImageAction]);
}
