// DOM input → the scene's single interaction router. Kept tiny and React-free.
export type InteractHandler = () => boolean;

let handler: InteractHandler | null = null;

export function setInteractHandler(next: InteractHandler | null): void {
  handler = next;
}

export function requestWorldInteract(): boolean {
  return handler ? handler() : false;
}
