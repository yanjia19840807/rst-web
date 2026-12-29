<script setup lang="ts">
import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { computed } from 'vue'
import VChart from 'vue-echarts'
import type { ComposeOption } from 'echarts/core'
import type { BarSeriesOption } from 'echarts/charts'
import type { GridComponentOption, TooltipComponentOption } from 'echarts/components'

import ChartPanel from '@/components/ChartPanel.vue'
import { Card, CardContent } from '@/components/ui/card'
import { CHART_UPDATE_OPTIONS, useChartTheme } from '@/lib/chartTheme'
import { floatingTooltip } from '@/lib/chartTooltip'

import type { DailyCount } from '../types'

use([CanvasRenderer, BarChart, GridComponent, TooltipComponent])

type ChartOption = ComposeOption<BarSeriesOption | GridComponentOption | TooltipComponentOption>

const props = defineProps<{
  operations: DailyCount[]
}>()

const { colors: palette } = useChartTheme()

const total = computed(() => props.operations.reduce((sum, day) => sum + day.count, 0))

const option = computed<ChartOption>(() => {
  const colors = palette.value
  return {
    grid: { left: 40, right: 12, top: 12, bottom: 28 },
    tooltip: floatingTooltip({
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (value) => String(value),
    }),
    xAxis: {
      type: 'category',
      // Month and day; the year adds nothing over thirty days.
      data: props.operations.map((day) => day.date.slice(5)),
      axisLabel: { color: colors.axis, fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: colors.axis, fontSize: 11 },
      splitLine: { lineStyle: { color: colors.border } },
    },
    series: [
      {
        name: 'Operations',
        type: 'bar',
        data: props.operations.map((day) => day.count),
        itemStyle: { color: colors.center },
        barMaxWidth: 24,
      },
    ],
  }
})
</script>

<template>
  <Card>
    <CardContent>
      <ChartPanel
        heading="card"
        title="Operations per day"
        :description="`${total} audit events in the last ${operations.length} days.`"
        :expandable="total > 0"
        frame-class="h-64 min-w-0"
      >
        <template #chart>
          <VChart
            class="h-full w-full"
            :option="option"
            :update-options="CHART_UPDATE_OPTIONS"
            autoresize
          />
        </template>
        <template #empty>
          <p class="text-sm text-muted-foreground">No operations recorded.</p>
        </template>
      </ChartPanel>
    </CardContent>
  </Card>
</template>
