<script setup lang="ts" generic="TData, TValue">
import type { ColumnDef, VisibilityState } from '@tanstack/vue-table'
import { FlexRender, getCoreRowModel, useVueTable } from '@tanstack/vue-table'
import { computed } from 'vue'
import type { HTMLAttributes } from 'vue'

import ListLoading from '@/components/ListLoading.vue'
import { cn } from '@/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import './types'

const props = withDefaults(
  defineProps<{
    columns: ColumnDef<TData, TValue>[]
    data: TData[]
    pending?: boolean
    emptyText?: string
    tableClass?: string
    containerClass?: HTMLAttributes['class']
    class?: HTMLAttributes['class']
    fill?: boolean
    getRowId?: (row: TData, index: number) => string
    columnVisibility?: VisibilityState
  }>(),
  {
    emptyText: 'No results.',
  },
)

const table = useVueTable({
  get data() {
    return props.data
  },
  get columns() {
    return props.columns
  },
  getCoreRowModel: getCoreRowModel(),
  getRowId: (row, index) => (props.getRowId ? props.getRowId(row, index) : String(index)),
  state: {
    get columnVisibility() {
      return props.columnVisibility ?? {}
    },
  },
})

const headerGroups = computed(() => {
  void props.data
  void props.columns
  void props.columnVisibility
  return table.getHeaderGroups()
})

const rows = computed(() => {
  void props.data
  void props.columns
  void props.columnVisibility
  return table.getRowModel().rows
})

const colCount = computed(() => {
  void props.columns
  void props.columnVisibility
  return table.getVisibleLeafColumns().length
})
</script>

<template>
  <div
    :class="
      cn(
        'w-full min-w-0 rounded-md border bg-card',
        fill ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'overflow-x-auto',
        props.class,
      )
    "
  >
    <Table :class="tableClass" :container-class="cn(fill && 'min-h-0 flex-1', containerClass)">
      <TableHeader>
        <TableRow v-for="headerGroup in headerGroups" :key="headerGroup.id">
          <TableHead
            v-for="header in headerGroup.headers"
            :key="header.id"
            :class="header.column.columnDef.meta?.headerClass"
          >
            <FlexRender
              v-if="!header.isPlaceholder"
              :render="header.column.columnDef.header"
              :props="header.getContext()"
            />
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <template v-if="pending && !rows.length">
          <TableRow>
            <TableCell :colspan="colCount" class="p-0">
              <ListLoading class="sticky left-0 w-[100cqi]" />
            </TableCell>
          </TableRow>
        </template>
        <template v-else-if="rows.length">
          <TableRow
            v-for="row in rows"
            :key="row.id"
            :data-state="row.getIsSelected() && 'selected'"
          >
            <TableCell
              v-for="cell in row.getVisibleCells()"
              :key="cell.id"
              :class="cell.column.columnDef.meta?.cellClass"
            >
              <FlexRender
                :render="cell.column.columnDef.cell"
                :props="cell.getContext()"
              />
            </TableCell>
          </TableRow>
        </template>
        <TableRow v-else>
          <TableCell :colspan="colCount" class="p-0">
            <div
              class="sticky left-0 flex h-24 w-[100cqi] items-center justify-center text-center text-muted-foreground"
            >
              <slot name="empty">{{ emptyText }}</slot>
            </div>
          </TableCell>
        </TableRow>
      </TableBody>
      <TableFooter v-if="rows.length && $slots.footer">
        <slot name="footer" />
      </TableFooter>
    </Table>
  </div>
</template>
