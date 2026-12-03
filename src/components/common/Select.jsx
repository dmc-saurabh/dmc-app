import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Search } from 'lucide-react'

function normalizeOptions(options) {
  return options.map((option, index) => {
    if (typeof option === 'string') {
      return { value: option, label: option, key: `${option}-${index}` }
    }

    return {
      value: String(option.value ?? ''),
      label: String(option.label ?? option.value ?? ''),
      key: `${option.value}-${option.label}-${index}`,
    }
  }).filter((option) => option.value)
}

export default function Select({
  id,
  name,
  value = '',
  options = [],
  onChange,
  onBlur,
  placeholder = 'Select an option',
  disabled = false,
  required = false,
  invalid = false,
  labelledBy,
  allowCustom = false,
  portal = false,
  className = '',
}) {
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const searchRef = useRef(null)
  const optionRefs = useRef([])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [portalPosition, setPortalPosition] = useState(null)
  const normalizedOptions = normalizeOptions(options)
  const selectedOption = normalizedOptions.find((option) => option.value === value)
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filteredOptions = normalizedOptions.filter((option) =>
    option.label.toLocaleLowerCase().includes(normalizedQuery)
  )
  const customValue = query.trim()
  const showCustomOption = allowCustom &&
    customValue &&
    !normalizedOptions.some((option) =>
      option.value.toLocaleLowerCase() === customValue.toLocaleLowerCase()
    )
  const listboxId = `${id}-options`

  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return undefined

    const closeOnOutsideClick = (event) => {
      if (
        !rootRef.current?.contains(event.target) &&
        !menuRef.current?.contains(event.target)
      ) {
        setOpen(false)
        onBlur?.({ target: { name, value } })
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [name, onBlur, open, value])

  useEffect(() => {
    if (!open || !portal) return undefined

    let frameId
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return

      const viewportPadding = 8
      const width = Math.min(rect.width, window.innerWidth - viewportPadding * 2)
      const left = Math.min(
        Math.max(rect.left, viewportPadding),
        window.innerWidth - width - viewportPadding
      )
      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding
      const spaceAbove = rect.top - viewportPadding
      const opensAbove = spaceBelow < 260 && spaceAbove > spaceBelow
      const maxHeight = Math.max(
        120,
        Math.min(300, opensAbove ? spaceAbove : spaceBelow)
      )

      setPortalPosition({
        left,
        top: opensAbove
          ? Math.max(viewportPadding, rect.top - maxHeight - 4)
          : rect.bottom + 4,
        width,
        maxHeight,
      })
    }
    const schedulePositionUpdate = () => {
      window.cancelAnimationFrame(frameId)
      frameId = window.requestAnimationFrame(updatePosition)
    }

    schedulePositionUpdate()
    window.addEventListener('resize', schedulePositionUpdate)
    window.addEventListener('scroll', schedulePositionUpdate, true)
    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', schedulePositionUpdate)
      window.removeEventListener('scroll', schedulePositionUpdate, true)
    }
  }, [open, portal])

  const selectValue = (nextValue) => {
    onChange?.(nextValue)
    onBlur?.({ target: { name, value: nextValue } })
    setOpen(false)
    setQuery('')
    triggerRef.current?.focus()
  }

  const openOptions = () => {
    if (!disabled) {
      setQuery('')
      setOpen(true)
    }
  }

  const handleTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openOptions()
    }
  }

  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      optionRefs.current[0]?.focus()
    } else if (event.key === 'Enter' && filteredOptions[0]) {
      event.preventDefault()
      selectValue(filteredOptions[0].value)
    } else if (event.key === 'Escape') {
      setOpen(false)
      triggerRef.current?.focus()
    }
  }

  const handleOptionKeyDown = (event, index) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      optionRefs.current[Math.min(index + 1, filteredOptions.length - 1)]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (index === 0) searchRef.current?.focus()
      else optionRefs.current[index - 1]?.focus()
    } else if (event.key === 'Escape') {
      setOpen(false)
      triggerRef.current?.focus()
    }
  }

  const menu = open && (
    <div
      ref={menuRef}
      className={`${
        portal
          ? 'fixed z-[10001]'
          : 'absolute left-0 top-full z-[70] mt-1 w-full min-w-[12rem]'
      } overflow-hidden rounded-xl border border-border bg-card shadow-xl`}
      style={portal
        ? portalPosition
          ? {
              left: portalPosition.left,
              top: portalPosition.top,
              width: portalPosition.width,
              maxHeight: portalPosition.maxHeight,
            }
          : { visibility: 'hidden' }
        : undefined}
    >
      <div className="flex items-center gap-2 border-b border-border px-3">
        <Search size={15} className="shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleSearchKeyDown}
          placeholder="Search options"
          aria-label={`Search ${name || 'options'}`}
          className="h-10 min-w-0 flex-1 bg-transparent text-left text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <div
        id={listboxId}
        role="listbox"
        aria-labelledby={labelledBy}
        className="overflow-y-auto p-1"
        style={portalPosition && portal
          ? { maxHeight: Math.max(portalPosition.maxHeight - 42, 78) }
          : { maxHeight: '15rem' }}
      >
        {filteredOptions.map((option, index) => (
          <button
            ref={(element) => { optionRefs.current[index] = element }}
            id={`${listboxId}-${index}`}
            key={option.key}
            type="button"
            role="option"
            aria-selected={value === option.value}
            onClick={() => selectValue(option.value)}
            onKeyDown={(event) => handleOptionKeyDown(event, index)}
            className="flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          >
            <span className="min-w-0 flex-1 whitespace-normal">{option.label}</span>
            {value === option.value && (
              <Check size={15} className="shrink-0 text-primary" aria-hidden="true" />
            )}
          </button>
        ))}

        {showCustomOption && (
          <button
            type="button"
            role="option"
            aria-selected={false}
            onClick={() => selectValue(customValue)}
            className="min-h-10 w-full rounded-lg px-3 py-2 text-left text-sm text-primary hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          >
            Use “{customValue}”
          </button>
        )}

        {filteredOptions.length === 0 && !showCustomOption && (
          <p className="px-3 py-4 text-center text-sm text-muted-foreground">
            No matching options.
          </p>
        )}
      </div>
    </div>
  )

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-labelledby={labelledBy}
        aria-required={required}
        aria-invalid={invalid}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openOptions())}
        onKeyDown={handleTriggerKeyDown}
        className={`${className || 'h-11 w-full rounded-xl border border-input bg-card px-3 text-sm'} inline-flex items-center justify-between gap-3 text-left disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <span className={`min-w-0 flex-1 truncate ${selectedOption ? 'text-foreground' : 'text-muted-foreground'}`}>
          {selectedOption?.label || value || placeholder}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && !portal && menu}
      {open && portal && portalPosition && createPortal(menu, window.document.body)}
    </div>
  )
}
