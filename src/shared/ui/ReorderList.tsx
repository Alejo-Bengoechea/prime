import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { moveItem } from '../lib/text';
import { cx } from './cx';

interface Item {
  id: string;
  /** Nombre para lectores de pantalla. */
  label: string;
}

interface ReorderListProps<T extends Item> {
  items: T[];
  render: (item: T, index: number) => ReactNode;
  onMove: (from: number, to: number) => void;
}

const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** Lista que se ordena arrastrando el asa, con ratón, dedo o teclado. */
export function ReorderList<T extends Item>({ items, render, onMove }: ReorderListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Orden local hasta que la base de datos confirma, para que la fila no salte.
  const signature = items.map((i) => i.id).join();
  const [local, setLocal] = useState<{ from: string; ids: string[] } | null>(null);
  const byId = new Map(items.map((i) => [i.id, i]));
  const ordered = local?.from === signature ? local.ids.flatMap((id) => byId.get(id) ?? []) : items;

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = ordered.findIndex((i) => i.id === active.id);
    const to = ordered.findIndex((i) => i.id === over.id);
    setLocal({ from: signature, ids: moveItem(ordered, from, to).map((i) => i.id) });
    onMove(from, to);
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[vertical]} onDragEnd={handleDragEnd}>
      <SortableContext items={ordered} strategy={verticalListSortingStrategy}>
        <ol className="flex flex-col">
          {ordered.map((item, index) => (
            <Row key={item.id} item={item}>
              {render(item, index)}
            </Row>
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

function Row({ item, children }: { item: Item; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cx('flex min-h-14 items-center gap-2 border-b border-line last:border-0', isDragging && 'relative z-10 rounded-control bg-raised')}
    >
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Move ${item.label}`}
        className="grid size-11 shrink-0 cursor-grab touch-none place-items-center text-faint active:cursor-grabbing"
      >
        <GripVertical size={20} />
      </button>
    </li>
  );
}
