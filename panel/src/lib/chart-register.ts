import { BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip } from 'chart.js'

// Yalnız kullanılan parçalar (Web Rapor §5): panelde yalnız sütun/çubuk grafik var.
Chart.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)
