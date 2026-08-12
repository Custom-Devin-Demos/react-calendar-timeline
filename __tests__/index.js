import React from 'react'
import { render, cleanup } from '@testing-library/react'
import Timeline from 'lib/Timeline'

import moment from 'moment'

const groups = [
  { id: 2, title: 'group 2' },
  { id: 1, title: 'group 1' },
  { id: 3, title: 'group 3' }
]

const items = [
  {
    id: 1,
    group: 1,
    title: 'item 1',
    start_time: moment('1995-12-25').valueOf(),
    end_time: moment('1995-12-25')
      .add(1, 'hour')
      .valueOf()
  },
  {
    id: 2,
    group: 2,
    title: 'item 2',
    start_time: moment('1995-12-25')
      .add(-0.5, 'hour')
      .valueOf(),
    end_time: moment('1995-12-25')
      .add(0.5, 'hour')
      .valueOf()
  },
  {
    id: 3,
    group: 3,
    title: 'item 3',
    start_time: moment('1995-12-25')
      .add(2, 'hour')
      .valueOf(),
    end_time: moment('1995-12-25')
      .add(3, 'hour')
      .valueOf()
  }
]

const defaultTimeProps = {
  defaultTimeStart: moment('1995-12-25')
    .add(-12, 'hour')
    .valueOf(),
  defaultTimeEnd: moment('1995-12-25')
    .add(12, 'hour')
    .valueOf()
}

const renderedItems = container =>
  Array.from(container.querySelectorAll('.rct-items > *')).map(item => ({
    title: item.textContent,
    top: parseFloat(item.style.top)
  }))

describe('Timeline', () => {
  afterEach(cleanup)

  it('shows grouping no matter of the group order', () => {
    const { container } = render(
      <Timeline groups={groups} items={items} {...defaultTimeProps} />
    )

    const itemsOrder = renderedItems(container).sort((a, b) => a.top - b.top)

    expect(itemsOrder[0].title).toBe('item 2')
    expect(itemsOrder[1].title).toBe('item 1')
    expect(itemsOrder[2].title).toBe('item 3')
  })

  it('assigns top dimension to all items', () => {
    const { container } = render(
      <Timeline groups={groups} items={items} {...defaultTimeProps} />
    )

    renderedItems(container).forEach(item => {
      expect(item.top).not.toBeNaN()
    })
  })

  it('renders component with empty groups', () => {
    expect(() =>
      render(<Timeline groups={[]} items={items} {...defaultTimeProps} />)
    ).not.toThrow()
  })

  it('renders items without corresponding group', () => {
    const itemsNoValidGroup = [
      {
        start_time: moment('1995-12-25')
          .add(-2, 'hour')
          .valueOf(),
        end_time: moment('1995-12-25')
          .add(2, 'hour')
          .valueOf(),
        group: -1, // this ID is not found in groups!
        id: 1,
        title: 'Title'
      }
    ]

    expect(() =>
      render(
        <Timeline
          groups={groups}
          items={itemsNoValidGroup}
          {...defaultTimeProps}
        />
      )
    ).not.toThrow()
  })

  it('passes correct props to plugins', () => {
    const pluginProps = {}
    const Plugin = props => {
      Object.assign(pluginProps, props)
      return <div className="test-plugin" />
    }

    render(
      <Timeline groups={[]} items={items} stackItems {...defaultTimeProps}>
        <Plugin />
      </Timeline>
    )

    expect(typeof pluginProps.canvasTimeStart).toBe('number')
    expect(typeof pluginProps.canvasTimeEnd).toBe('number')
    expect(typeof pluginProps.canvasWidth).toBe('number')
    expect(typeof pluginProps.visibleTimeStart).toBe('number')
    expect(typeof pluginProps.visibleTimeEnd).toBe('number')
    expect(typeof pluginProps.height).toBe('number')

    expect(typeof pluginProps.minUnit).toBe('string')

    expect(typeof pluginProps.dimensionItems).toBe('object')
    expect(typeof pluginProps.items).toBe('object')
    expect(typeof pluginProps.groups).toBe('object')
    expect(typeof pluginProps.keys).toBe('object')
    expect(typeof pluginProps.timeSteps).toBe('object')

    expect(pluginProps.selected).toBeInstanceOf(Array)
    expect(pluginProps.groupHeights).toBeInstanceOf(Array)
    expect(pluginProps.groupTops).toBeInstanceOf(Array)
  })

  it('should render items', () => {
    const { container } = render(
      <Timeline items={items} groups={groups} {...defaultTimeProps} />
    )

    expect(container.querySelectorAll('div.rct-item')).toHaveLength(3)
  })

  it('should render custom elements using itemRenderer with title', () => {
    const itemRenderer = ({ item, itemContext, getItemProps }) => {
      const { key, ...itemProps } = getItemProps(item.itemProps)
      return (
        <h1 key={key} {...itemProps}>
          {itemContext.title}
        </h1>
      )
    }

    const { container } = render(
      <Timeline
        items={items}
        groups={groups}
        itemRenderer={itemRenderer}
        {...defaultTimeProps}
      />
    )

    const wrapperItems = container.querySelectorAll('h1.rct-item')
    expect(wrapperItems).toHaveLength(3)
    wrapperItems.forEach((item, index) => {
      expect(item.textContent).toEqual(items[index].title)
    })
  })
})
