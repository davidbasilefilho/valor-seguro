import { Toast } from "@base-ui/react/toast";
import { IconX } from "@tabler/icons-react";

import { toasts } from "./toasts";

function List() {
  const { toasts: items } = Toast.useToastManager();
  return items.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      swipeDirection={["down", "right"]}
      className="absolute right-0 bottom-0 left-0 z-[calc(1000-var(--toast-index))] [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*0.6rem)))_scale(calc(1-(var(--toast-index)*0.05)))] rounded-md bg-foreground text-background shadow-lg transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] select-none data-ending-style:[transform:translateY(140%)] data-ending-style:opacity-0 data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-offset-y)*-1-(var(--toast-index)*0.5rem)+var(--toast-swipe-movement-y)))] data-limited:opacity-0 data-starting-style:[transform:translateY(140%)]">
      <Toast.Content className="flex items-center gap-2 py-2 pr-2 pl-4 transition-opacity data-behind:opacity-0 data-expanded:opacity-100">
        <div className="min-w-0 flex-1 py-1.5">
          <Toast.Title className="text-sm font-medium break-words" />
          <Toast.Description className="mt-0.5 text-sm opacity-80" />
        </div>
        <Toast.Action className="h-9 shrink-0 rounded-md px-3 text-sm font-semibold text-realce outline-none hover:bg-background/10 focus-visible:ring-2 focus-visible:ring-realce dark:text-primary-foreground dark:underline dark:underline-offset-4" />
        <Toast.Close
          aria-label="Fechar aviso"
          className="grid size-9 shrink-0 place-items-center rounded-md outline-none hover:bg-background/10 focus-visible:ring-2 focus-visible:ring-realce">
          <IconX className="size-4" />
        </Toast.Close>
      </Toast.Content>
    </Toast.Root>
  ));
}

export function Toaster({ children }: { children: React.ReactNode }) {
  return (
    <Toast.Provider toastManager={toasts} timeout={5_000}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 z-50 mx-auto max-w-sm md:right-6 md:bottom-6 md:left-auto md:w-full">
          <List />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}
