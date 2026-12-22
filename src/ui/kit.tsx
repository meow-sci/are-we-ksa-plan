import type { ReactNode } from 'react'
import {
  Button as AriaButton,
  Checkbox,
  Dialog,
  Disclosure,
  DisclosurePanel,
  Group,
  Input,
  Link,
  ListBox,
  ListBoxItem,
  Modal,
  ModalOverlay,
  NumberField,
  Popover,
  SearchField,
  Select,
  SelectValue,
  type ButtonProps,
} from 'react-aria-components'
import { Check, ChevronDown, Search } from 'lucide-react'

export function Button(props: ButtonProps) {
  return <AriaButton {...props} />
}
export function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { id: string; name: string; disabled?: boolean }[]
  onChange: (id: string) => void
}) {
  return (
    <Select
      aria-label={label}
      className="choice"
      value={value}
      onChange={(k) => {
        if (k !== null) onChange(String(k))
      }}
    >
      <Button className="pick">
        <SelectValue />
        <ChevronDown size={15} />
      </Button>
      <Popover className="menu">
        <ListBox>
          {options.map((o) => (
            <ListBoxItem key={o.id} id={o.id} textValue={o.name} isDisabled={o.disabled}>
              {o.name}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  )
}
export function Stepper({
  label,
  value,
  min = 1,
  max = 100,
  set,
}: {
  label: string
  value: number
  min?: number
  max?: number
  set: (n: number) => void
}) {
  return (
    <NumberField
      aria-label={label}
      value={value}
      minValue={min}
      maxValue={max}
      onChange={(x) => set(Number.isFinite(x) ? x : min)}
      formatOptions={{ useGrouping: false }}
    >
      <Group className="stepper">
        <Button slot="decrement" aria-label={'Decrease ' + label}>
          −
        </Button>
        <Input aria-label={label} />
        <Button slot="increment" aria-label={'Increase ' + label}>
          +
        </Button>
      </Group>
    </NumberField>
  )
}
export function Find({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <SearchField className="search" aria-label={label} value={value} onChange={onChange}>
      <Search size={16} />
      <Input placeholder={label + '...'} />
    </SearchField>
  )
}
export function Toggle({
  value,
  set,
  children,
}: {
  value: boolean
  set: (v: boolean) => void
  children: ReactNode
}) {
  return (
    <Checkbox className="toggle row" isSelected={value} onChange={set}>
      <span>
        <Check size={14} />
      </span>
      {children}
    </Checkbox>
  )
}
export function Expand({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  return (
    <Disclosure className="expand">
      <Button className="summary" slot="trigger">
        {heading}
        <ChevronDown size={15} />
      </Button>
      <DisclosurePanel>{children}</DisclosurePanel>
    </Disclosure>
  )
}
export function Popup({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  return (
    <ModalOverlay
      className="shade"
      isOpen
      isDismissable
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Modal className="modal">
        <Dialog aria-label={label}>{children}</Dialog>
      </Modal>
    </ModalOverlay>
  )
}
export function Download({
  file,
  content,
  children,
}: {
  file: string
  content: string
  children: ReactNode
}) {
  return (
    <Link download={file} href={'data:application/octet-stream;charset=utf-8,' + encodeURIComponent(content)}>
      {children}
    </Link>
  )
}
