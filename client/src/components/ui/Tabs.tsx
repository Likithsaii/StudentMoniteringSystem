import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

export interface TabItem {
  id: string
  label: string
  panel: ReactNode
}

interface TabsProps {
  tabs: readonly TabItem[]
  defaultTab?: string
  ariaLabel: string
}

/**
 * WAI-ARIA tabs: arrow keys, Home and End move between tabs, and only the active tab can be tabbed to.
 * Only the active panel is rendered, so a panel that fetches data does so when its tab is first opened.
 */
const Tabs = ({ tabs, defaultTab, ariaLabel }: TabsProps) => {
  const [active, setActive] = useState(defaultTab ?? tabs[0]?.id)
  const prefix = useId()
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({})

  const select = (id: string) => {
    setActive(id)
    buttons.current[id]?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1
    const target =
      e.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
      : e.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (target === null) return
    e.preventDefault()
    select(tabs[target].id)
  }

  const current = tabs.find((t) => t.id === active) ?? tabs[0]

  return (
    <div className="tabs">
      <div className="tabs__list" role="tablist" aria-label={ariaLabel}>
        {tabs.map((tab, i) => {
          const selected = tab.id === current.id
          return (
            <button
              key={tab.id}
              ref={(el) => {
                buttons.current[tab.id] = el
              }}
              type="button"
              role="tab"
              id={`${prefix}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${prefix}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={`tabs__tab${selected ? ' is-active' : ''}`}
              onClick={() => setActive(tab.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        id={`${prefix}-panel-${current.id}`}
        aria-labelledby={`${prefix}-tab-${current.id}`}
        className="tabs__panel"
        tabIndex={0}
      >
        {current.panel}
      </div>
    </div>
  )
}

export default Tabs
