import type { ItemRendererProps } from '../../../src/index'
import type { ShiftConflict } from '../../../src/demo/restaurant/conflicts'
import type { Shift, ShiftRole } from '../../../src/demo/restaurant/types'

const ROLE_COLORS: Record<ShiftRole, string> = {
  server: '#2f80ed',
  cook: '#27ae60',
  bartender: '#8e44ad',
  host: '#e67e22',
  dishwasher: '#16a085',
  manager: '#2d3436',
}

type Props = ItemRendererProps<Shift> & {
  conflicts: ShiftConflict[]
}

export default function ShiftItemRenderer({ item, itemContext, getItemProps, getResizeProps, conflicts }: Props) {
  const { left: leftResizeProps, right: rightResizeProps } = getResizeProps()
  const hasConflict = conflicts.length > 0
  const conflictMessages = conflicts.map((conflict) => conflict.message).join('\n')

  const background = hasConflict ? '#e74c3c' : ROLE_COLORS[item.role]
  const tooltip = hasConflict ? `Conflicts:\n${conflictMessages}` : itemContext.title

  return (
    <div
      {...getItemProps({
        className: hasConflict ? 'rct-shift rct-shift--conflict' : 'rct-shift',
        style: {
          background,
          backgroundColor: background,
          border: hasConflict ? '2px solid #7b1a10' : `1px solid ${background}`,
          borderRadius: 4,
          color: '#fff',
        },
      })}
      title={tooltip}
    >
      {itemContext.useResizeHandle ? <div {...leftResizeProps} /> : ''}

      <div
        className="rct-item-content rct-shift-content"
        title={tooltip}
        style={{ maxHeight: `${itemContext.dimensions.height}` }}
      >
        {hasConflict ? <span className="rct-shift-warning">⚠</span> : null}
        <span className="rct-shift-title">{itemContext.title}</span>
      </div>

      {itemContext.useResizeHandle ? <div {...rightResizeProps} /> : ''}
    </div>
  )
}
