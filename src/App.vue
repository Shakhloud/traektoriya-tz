<template>
  <div id="app">
    <header class="app-header">
      <h1>Управление автомобилями</h1>
      <div v-if="hasLocalChanges" class="local-changes-notice">⚠️ Изменения сохраняются локально в вашем браузере</div>
    </header>

    <main class="app-main">
      <div class="sidebar">
        <VehicleForm :editing-vehicle="editingVehicle" @saved="handleSave" @cancelled="handleCancel" />
      </div>

      <div class="content">
        <VehicleList @edit="handleEdit" />
      </div>
    </main>

    <div class="map-section">
      <VehicleMap :vehicles="vehicles" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useStore } from 'vuex'
import VehicleList from '@/components/VehicleList.vue'
import VehicleForm from '@/components/VehicleForm.vue'
import VehicleMap from '@/components/VehicleMap.vue'
import type { Vehicle } from '@/types/vehicle'

const store = useStore()
const editingVehicle = ref<Vehicle | null>(null)

const vehicles = computed(() => store.state.vehicles)
const hasLocalChanges = computed(() => store.getters.hasLocalChanges)

onMounted(() => {
  store.dispatch('fetchVehicles')
})

const handleEdit = (vehicle: Vehicle) => {
  editingVehicle.value = vehicle
}

const handleSave = () => {
  editingVehicle.value = null
  store.dispatch('fetchVehicles') // Обновляем список
}

const handleCancel = () => {
  editingVehicle.value = null
}
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'Arial', sans-serif;
  background-color: #f5f5f5;
}

#app {
  min-height: 100vh;
}

.app-header {
  background: #2c3e50;
  color: white;
  padding: 1rem 2rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.app-main {
  display: grid;
  grid-template-columns: 400px 1fr;
  gap: 20px;
  padding: 20px;
}

.sidebar {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.content {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.map-section {
  padding: 0 20px 20px;
}

.local-changes-notice {
  background: #fff3cd;
  color: #856404;
  padding: 8px 12px;
  border-radius: 4px;
  margin-top: 10px;
  font-size: 14px;
  border: 1px solid #ffeaa7;
}
</style>
