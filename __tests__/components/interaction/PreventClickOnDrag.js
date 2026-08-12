import React from 'react'
import { render, fireEvent, cleanup } from '@testing-library/react'
import { noop } from 'test-utility'
import PreventClickOnDrag from 'lib/interaction/PreventClickOnDrag'

const defaultClickTolerance = 10

const renderPreventClickOnDrag = (children, props = {}) => {
  const { container } = render(
    <PreventClickOnDrag clickTolerance={defaultClickTolerance} {...props}>
      {children}
    </PreventClickOnDrag>
  )
  return container.firstChild
}

const drag = (element, from, to) => {
  fireEvent.mouseDown(element, { clientX: from })
  fireEvent.mouseUp(element, { clientX: to })
  fireEvent.click(element)
}

describe('PreventClickOnDrag', () => {
  afterEach(cleanup)

  it('should prevent click if element is dragged further than clickTolerance pixels forwards', () => {
    const onClickMock = jest.fn()
    const element = renderPreventClickOnDrag(<div />, { onClick: onClickMock })

    drag(element, 100, 100 + defaultClickTolerance + 1)

    expect(onClickMock).not.toHaveBeenCalled()
  })

  it('should prevent click if element is dragged further than clickTolerance pixels backwards', () => {
    const onClickMock = jest.fn()
    const element = renderPreventClickOnDrag(<div />, { onClick: onClickMock })

    drag(element, 100, 100 - defaultClickTolerance - 1)

    expect(onClickMock).not.toHaveBeenCalled()
  })

  it('should not prevent click if element is dragged less than clickTolerance pixels forwards', () => {
    const onClickMock = jest.fn()
    const element = renderPreventClickOnDrag(<div />, { onClick: onClickMock })

    drag(element, 100, 100 + defaultClickTolerance - 1)

    expect(onClickMock).toHaveBeenCalledTimes(1)
  })

  it('should not prevent click if element is dragged less than clickTolerance pixels backwards', () => {
    const onClickMock = jest.fn()
    const element = renderPreventClickOnDrag(<div />, { onClick: onClickMock })

    drag(element, 100, 100 - defaultClickTolerance + 1)

    expect(onClickMock).toHaveBeenCalledTimes(1)
  })

  it('should not prevent click if first interaction was drag but second is click', () => {
    const onClickMock = jest.fn()
    const element = renderPreventClickOnDrag(<div />, { onClick: onClickMock })

    drag(element, 100, 100 + defaultClickTolerance + 1)

    expect(onClickMock).not.toHaveBeenCalled()

    drag(element, 100, 100 + defaultClickTolerance - 1)

    expect(onClickMock).toHaveBeenCalled()
  })

  it('calls all other event handlers in wrapped component', () => {
    const doubleClickMock = jest.fn()
    const element = renderPreventClickOnDrag(
      <div onDoubleClick={doubleClickMock} />,
      { onClick: jest.fn() }
    )

    fireEvent.doubleClick(element)

    expect(doubleClickMock).toHaveBeenCalled()
  })

  it('only allows single children element', () => {
    // dont emit propType error
    jest.spyOn(global.console, 'error').mockImplementation(noop)
    expect(() =>
      render(
        <PreventClickOnDrag
          onClick={noop}
          clickTolerance={defaultClickTolerance}
        >
          <div>hey</div>
          <div>hi</div>
          <div>how are ya </div>
        </PreventClickOnDrag>
      )
    ).toThrowError(
      'React.Children.only expected to receive a single React element child'
    )

    jest.restoreAllMocks()
  })
})
