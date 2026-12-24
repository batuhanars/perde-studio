import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js'

// Yalnız kullanılan parçalar (Web Rapor §5): panelde sütun/çubuk ve halka grafik var.
Chart.register(CategoryScale, LinearScale, ArcElement, BarElement, Tooltip, Legend)
