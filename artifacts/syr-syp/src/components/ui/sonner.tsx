"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      position="top-center"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:border-border group-[.toaster]:shadow-xl group-[.toaster]:rounded-2xl group-[.toaster]:text-sm group-[.toaster]:font-bold",
          title:
            "group-[.toast]:font-bold",
          description:
            "group-[.toast]:text-muted-foreground group-[.toast]:font-normal",
          success:
            "group-[.toaster]:text-green-600 dark:group-[.toaster]:text-green-400",
          error:
            "group-[.toaster]:text-red-600 dark:group-[.toaster]:text-red-400",
          warning:
            "group-[.toaster]:text-amber-600 dark:group-[.toaster]:text-amber-400",
          info:
            "group-[.toaster]:text-blue-600 dark:group-[.toaster]:text-blue-400",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
