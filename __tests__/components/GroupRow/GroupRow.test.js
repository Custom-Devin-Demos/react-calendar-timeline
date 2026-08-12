import React from 'react'
import { render, fireEvent, cleanup } from '@testing-library/react'
import { noop } from 'test-utility'
import GroupRow from 'lib/row/GroupRow'

const defaultProps = {
  onClick: noop,
  onDoubleClick: noop,
  onContextMenu: noop,
  isEvenRow: false,
  clickTolerance: 10,
  style: {},
  group: {}
}

const renderGroupRow = props => {
  const { container } = render(<GroupRow {...defaultProps} {...props} />)
  return container.firstChild
}

describe('GroupRow', () => {
  afterEach(cleanup)

  it('calls passed in onDoubleClick', () => {
    const onDoubleClickMock = jest.fn()
    const row = renderGroupRow({ onDoubleClick: onDoubleClickMock })

    fireEvent.doubleClick(row)

    expect(onDoubleClickMock).toHaveBeenCalledTimes(1)
  })

  it('calls passed in onClick', () => {
    const onClickMock = jest.fn()
    const row = renderGroupRow({ onClick: onClickMock })

    fireEvent.mouseDown(row)
    fireEvent.mouseUp(row)
    fireEvent.click(row)

    expect(onClickMock).toHaveBeenCalledTimes(1)
  })

  it('calls passed in onContextMenu', () => {
    const onContextMenuMock = jest.fn()
    const row = renderGroupRow({ onContextMenu: onContextMenuMock })

    fireEvent.contextMenu(row)

    expect(onContextMenuMock).toHaveBeenCalledTimes(1)
  })

  it('assigns "rct-hl-even" class if isEvenRow is true', () => {
    const row = renderGroupRow({ isEvenRow: true })

    expect(row.getAttribute('class').trim()).toBe('rct-hl-even')
  })

  it('assigns "rct-hl-odd" if isEvenRow is false', () => {
    const row = renderGroupRow({ isEvenRow: false })

    expect(row.getAttribute('class').trim()).toBe('rct-hl-odd')
  })

  it('passes style prop to style', () => {
    const style = { border: '1px solid black' }
    const row = renderGroupRow({ style })

    expect(row.style.border).toBe(style.border)
  })
})
