"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { XIcon } from "@/components/icons"
import { Drawer as DrawerPrimitive } from "vaul"

function Drawer({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  return <DrawerPrimitive.Root data-slot="drawer" {...props} />
}

function DrawerTrigger({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />
}

function DrawerPortal({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />
}

function DrawerClose({
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        "fixed inset-0 z-40 bg-dim",
        className
      )}
      {...props}
    />
  )
}

function DrawerContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          "group/drawer-content fixed inset-x-0 bottom-0 z-50 mx-auto flex h-auto w-full max-w-[480px] flex-col rounded-t-surface bg-paper px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] text-ink outline-none",
          className
        )}
        {...props}
      >
        <div className="mx-auto mb-4 h-1 w-10 shrink-0 bg-faint" aria-hidden="true" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
}

function DrawerHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "flex flex-col gap-0.5",
        className
      )}
      {...props}
    />
  )
}

function DrawerFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn("mt-auto flex flex-col gap-2", className)}
      {...props}
    />
  )
}

function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn(
        "mb-3 text-[17px] font-bold text-ink",
        className
      )}
      {...props}
    />
  )
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-[14px] text-label", className)}
      {...props}
    />
  )
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
}

/**
 * MOK 바텀시트: 위의 shadcn Drawer 조각을 조립한 것. 몽타주에는 바텀시트가 없어 모달 값(딤·여백)을 빌려 MOK 고유 요소로 설계했다.
 * 위쪽 라운드 16, 뒤 딤 #171719 22%, 위쪽 손잡이 표시. 아래로 끌거나 배경·Esc로 닫는다.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
  className,
  showClose = false,
}: {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  /** 제목 줄 오른쪽에 × 닫기 버튼(아이콘 20, 눌리는 영역 44)을 둔다 */
  showClose?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <Drawer open={open} onOpenChange={(o) => !o && onClose()}>
      <DrawerContent aria-describedby={undefined} className={className}>
        {showClose ? (
          <div className="mb-3 flex items-center justify-between gap-2">
            <DrawerTitle className="mb-0">{title}</DrawerTitle>
            <button
              type="button"
              aria-label="닫기"
              onClick={onClose}
              className="-mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-control text-ink outline-none active:bg-line-soft focus-visible:ring-4 focus-visible:ring-brand-ring"
            >
              <XIcon />
            </button>
          </div>
        ) : (
          <DrawerTitle>{title}</DrawerTitle>
        )}
        {children}
      </DrawerContent>
    </Drawer>
  )
}
