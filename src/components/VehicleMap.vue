<template>
  <div class="vehicle-map">
    <h2>Карта автомобилей</h2>
    
    <div class="map-controls">
      <button @click="initializeMap" class="refresh-btn" :disabled="isLoading">
        {{ isLoading ? 'Загрузка...' : isMapReady ? 'Обновить карту' : 'Показать карту' }}
      </button>
      <span v-if="isMapReady" class="markers-count">
        Машин на карте: {{ currentMarkersCount }}
      </span>
    </div>

    <div v-if="!isMapReady" class="map-placeholder">
      <div v-if="isLoading" class="map-loading">
        <div class="spinner"></div>
        <p>Загрузка карты...</p>
      </div>
      <div v-else-if="error" class="map-error">
        <p>{{ error }}</p>
        <button @click="initializeMap" class="retry-btn">Попробовать снова</button>
      </div>
      <div v-else class="map-prompt">
        <p>Нажмите "Показать карту" для загрузки</p>
      </div>
    </div>

    <!-- Контейнер карты -->
    <div 
      v-show="isMapReady" 
      class="map-wrapper"
    >
      <div 
        ref="mapContainer" 
        class="map-container"
      ></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick, defineProps } from 'vue';
import type { Vehicle } from '@/types/vehicle';

interface Props {
  vehicles: Vehicle[];
}

const props = defineProps<Props>();

// Refs
const mapContainer = ref<HTMLElement>();
const isLoading = ref(false);
const error = ref<string>('');
const isMapReady = ref(false);
const currentMarkersCount = ref(0);
const isFirstLoad = ref(true);

// Начальные настройки карты - центр на СПб, но без ограничений
const INITIAL_CENTER = [59.939095, 30.315868]; // Центр Санкт-Петербурга
const INITIAL_ZOOM = 10; // Начальное приближение

// Leaflet variables
let map: any = null;
let markers: any[] = [];

// Проверка загрузки Leaflet
const isLeafletLoaded = (): boolean => {
  return !!(window as any).L;
};

// Загрузка Leaflet
const loadLeaflet = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (isLeafletLoaded()) {
      resolve();
      return;
    }

    if ((window as any).leafletLoading) {
      const interval = setInterval(() => {
        if (isLeafletLoaded()) {
          clearInterval(interval);
          resolve();
        }
      }, 100);
      return;
    }

    (window as any).leafletLoading = true;

    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    
    script.onload = () => {
      (window as any).leafletLoading = false;
      resolve();
    };
    
    script.onerror = () => {
      (window as any).leafletLoading = false;
      reject(new Error('Не удалось загрузить библиотеку карт'));
    };
    
    document.head.appendChild(script);
  });
};

// Инициализация карты
const initMap = (): boolean => {
  if (!mapContainer.value) {
    console.error('Map container not found');
    return false;
  }

  try {
    const L = (window as any).L;
    
    mapContainer.value.innerHTML = '';
    
    // Создаем карту с центром на СПб, но БЕЗ ограничений bounds
    map = L.map(mapContainer.value, {
      center: INITIAL_CENTER, // Начальный центр - СПб
      zoom: INITIAL_ZOOM,     // Начальное приближение
      zoomControl: true,
      attributionControl: false
      // Убраны maxBounds - карта может перемещаться куда угодно
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: ''
    }).addTo(map);

    setTimeout(() => {
      const attributionElements = document.querySelectorAll('.leaflet-control-attribution');
      attributionElements.forEach(el => el.remove());
    }, 100);

    setTimeout(() => {
      if (map) {
        map.invalidateSize();
      }
    }, 100);

    return true;
  } catch (err) {
    console.error('Error creating map:', err);
    return false;
  }
};

// Обновление маркеров
const updateMarkers = () => {
  if (!map || !isLeafletLoaded()) return;

  const L = (window as any).L;

  // Удаляем старые маркеры
  markers.forEach(marker => {
    if (map.hasLayer(marker)) {
      map.removeLayer(marker);
    }
  });
  markers = [];

  // Фильтруем машины с валидными координатами (теперь без ограничений по СПб)
  const validVehicles = props.vehicles.filter(vehicle => 
    vehicle.latitude && 
    vehicle.longitude &&
    !isNaN(vehicle.latitude) && 
    !isNaN(vehicle.longitude) &&
    Math.abs(vehicle.latitude) <= 90 && // Только проверка на валидные координаты
    Math.abs(vehicle.longitude) <= 180
  );

  // Создаем маркеры
  validVehicles.forEach(vehicle => {
    try {
      const carIcon = L.divIcon({
        html: '🚗',
        className: 'car-marker',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const marker = L.marker([vehicle.latitude, vehicle.longitude], {
        icon: carIcon
      })
        .addTo(map)
        .bindPopup(`
          <div class="vehicle-popup">
            <strong>${vehicle.name} ${vehicle.model}</strong><br>
            Год: ${vehicle.year}<br>
            Цена: $${vehicle.price.toLocaleString()}<br>
            Цвет: ${vehicle.color}<br>
            <small>Координаты: ${vehicle.latitude.toFixed(4)}, ${vehicle.longitude.toFixed(4)}</small>
          </div>
        `);
      
      markers.push(marker);
    } catch (err) {
      console.error('Error creating marker for vehicle:', vehicle, err);
    }
  });

  currentMarkersCount.value = markers.length;

  // Логика подстройки карты
  if (markers.length > 0) {
    try {
      const L = (window as any).L;
      const group = new L.FeatureGroup(markers);
      
      // При первой загрузке сохраняем начальный вид (СПб)
      if (isFirstLoad.value) {
        isFirstLoad.value = false;
      } else {
        // При последующих обновлениях подстраиваем под маркеры
        map.fitBounds(group.getBounds().pad(0.1));
      }
    } catch (err) {
      console.error('Error fitting bounds:', err);
      // При ошибке возвращаем на начальную позицию
      map.setView(INITIAL_CENTER, INITIAL_ZOOM);
    }
  } else {
    // Если нет маркеров, возвращаем на начальную позицию
    map.setView(INITIAL_CENTER, INITIAL_ZOOM);
  }

  setTimeout(() => {
    if (map) {
      map.invalidateSize();
      const attributionElements = document.querySelectorAll('.leaflet-control-attribution');
      attributionElements.forEach(el => el.remove());
    }
  }, 200);
};

// Основная функция инициализации
const initializeMap = async () => {
  if (isLoading.value) return;

  isLoading.value = true;
  error.value = '';

  try {
    if (isMapReady.value && map) {
      isFirstLoad.value = false;
      updateMarkers();
      isLoading.value = false;
      return;
    }

    await nextTick();
    
    if (!isLeafletLoaded()) {
      await loadLeaflet();
    }

    await new Promise(resolve => setTimeout(resolve, 150));
    
    const mapCreated = initMap();
    
    if (!mapCreated) {
      throw new Error('Не удалось инициализировать карту');
    }

    isFirstLoad.value = true;
    updateMarkers();
    isMapReady.value = true;

  } catch (err) {
    console.error('Map initialization failed:', err);
    error.value = err instanceof Error ? err.message : 'Ошибка загрузки карты';
  } finally {
    isLoading.value = false;
  }
};

// Очистка
const cleanupMap = () => {
  if (map) {
    try {
      map.remove();
    } catch (err) {
      console.error('Error removing map:', err);
    }
    map = null;
  }
  markers = [];
  isMapReady.value = false;
  isFirstLoad.value = true;
};

// Наблюдатели
watch(() => props.vehicles, () => {
  if (isMapReady.value && map) {
    isFirstLoad.value = false;
    updateMarkers();
  }
}, { deep: true });

// Жизненный цикл
onMounted(() => {
  setTimeout(() => {
    initializeMap();
  }, 800);
});

onUnmounted(() => {
  cleanupMap();
});
</script>

<style scoped>
.vehicle-map {
  padding: 20px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  margin: 20px 0;
}

.map-controls {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e9ecef;
}

.refresh-btn {
  padding: 10px 20px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: all 0.2s ease;
}

.refresh-btn:hover:not(:disabled) {
  background: #0056b3;
  transform: translateY(-1px);
}

.refresh-btn:disabled {
  background: #6c757d;
  cursor: not-allowed;
  transform: none;
}

.markers-count {
  font-size: 14px;
  color: #495057;
  font-weight: 500;
  background: white;
  padding: 6px 12px;
  border-radius: 20px;
  border: 1px solid #dee2e6;
}

.map-placeholder {
  height: 300px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
  border: 2px dashed #ced4da;
  border-radius: 12px;
  margin-bottom: 20px;
}

.map-loading {
  text-align: center;
  color: #6c757d;
}

.spinner {
  border: 3px solid #f3f3f3;
  border-top: 3px solid #007bff;
  border-radius: 50%;
  width: 30px;
  height: 30px;
  animation: spin 1s linear infinite;
  margin: 0 auto 15px;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.map-error {
  text-align: center;
  color: #dc3545;
}

.map-error p {
  margin-bottom: 15px;
  font-size: 14px;
}

.retry-btn {
  padding: 8px 16px;
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.retry-btn:hover {
  background: #c82333;
}

.map-prompt {
  text-align: center;
  color: #6c757d;
}

.map-prompt p {
  margin: 0;
  font-size: 14px;
}

.map-wrapper {
  position: relative;
  width: 100%;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  border: 1px solid #dee2e6;
}

.map-container {
  width: 100%;
  height: 500px;
  background: #f8f9fa;
}

/* Стили для кастомных маркеров */
:deep(.car-marker) {
  background: none !important;
  border: none !important;
  font-size: 20px;
  text-align: center;
  line-height: 24px;
}

/* Убираем ВСЕ элементы атрибуции */
:deep(.leaflet-control-attribution) {
  display: none !important;
}

:deep(.leaflet-container) {
  background: #f8f9fa;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

:deep(.leaflet-popup-content-wrapper) {
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}

:deep(.leaflet-popup-content) {
  margin: 12px 16px;
  line-height: 1.4;
  font-size: 13px;
}

:deep(.vehicle-popup) {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

:deep(.vehicle-popup strong) {
  color: #2c3e50;
  font-size: 14px;
  display: block;
  margin-bottom: 6px;
}

:deep(.vehicle-popup small) {
  color: #6c757d;
  font-size: 11px;
}

:deep(.leaflet-control-zoom) {
  border: none !important;
  border-radius: 6px !important;
  overflow: hidden;
  box-shadow: 0 2px 6px rgba(0,0,0,0.1);
}

:deep(.leaflet-control-zoom a) {
  background: white !important;
  color: #495057 !important;
  border: none !important;
  border-bottom: 1px solid #dee2e6 !important;
  width: 32px !important;
  height: 32px !important;
  line-height: 32px !important;
  font-size: 16px !important;
}

:deep(.leaflet-control-zoom a:hover) {
  background: #007bff !important;
  color: white !important;
}

:deep(.leaflet-control-zoom a:first-child) {
  border-radius: 6px 6px 0 0 !important;
}

:deep(.leaflet-control-zoom a:last-child) {
  border-bottom: none !important;
  border-radius: 0 0 6px 6px !important;
}
</style>