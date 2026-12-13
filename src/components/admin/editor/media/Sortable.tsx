"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

export type HandleProps = ReturnType<typeof useSortable>["listeners"] & ReturnType<typeof useSortable>["attributes"];

function Item<T extends { id: string }>({ item, render }: { item: T; render: (item: T, handle: HandleProps, dragging: boolean) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined, position: "relative" }}
    >
      {render(item, { ...attributes, ...listeners } as HandleProps, isDragging)}
    </div>
  );
}

/**
 * Drag to reorder. Drag starts from the handle (touch: press and drag immediately on the handle).
 */
export default function Sortable<T extends { id: string }>({
  items,
  onReorder,
  render,
  grid = false,
  className,
}: {
  items: T[];
  onReorder: (ids: string[]) => void;
  render: (item: T, handle: HandleProps, dragging: boolean) => React.ReactNode;
  grid?: boolean;
  className?: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const ids = items.map((i) => i.id);
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    onReorder(next);
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={grid ? rectSortingStrategy : verticalListSortingStrategy}>
        <div className={className}>
          {items.map((item) => (
            <Item key={item.id} item={item} render={render} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

export function DragHandle({ handle, label = "Drag to reorder", className = "" }: { handle: HandleProps; label?: string; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`flex min-h-11 min-w-11 cursor-grab touch-none items-center justify-center rounded-lg text-xl text-muted active:cursor-grabbing ${className}`}
      {...handle}
    >
      ⠿
    </button>
  );
}
