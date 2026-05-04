// Código creado para extraer las series de NEX-GDDP-CMIP6 para un nodo/punto en particular a escala diaria

// Leer este sitio para mayor detalle:
// https://developers.google.com/earth-engine/datasets/catalog/NASA_GDDP-CMIP6

//---------- Variables de entrada para extraer información ----------

// Nombre nodo o estación (sin espacios)

var output_name = 'Josemaria_aprox';

// Latitud y longitud del nodo

var lat= -28.506980;
var lon= -69.481422;


//---------- Código para extraer información ----------

// Fecha de inicio y final del período a descargar
// CMIP6 tiene periodo histórico desde 1950-01-01 hasta 2014-12-31 (se pone para el fin '2015-01-01')
// y proyectado desde 2015-01-01 a 2100-12-31 (se pone para el fin '2101-01-01')

var startDate = ee.Date('2015-01-01');
var endDate = ee.Date('2101-01-01');

// Lista de modelos a extraer (importa dado que no todos los modelos tienen todas las variables)

var models= [ 'ACCESS-CM2', 'ACCESS-ESM1-5', 'BCC-CSM2-MR', 'CMCC-CM2-SR5', 'CMCC-ESM2', 'CNRM-CM6-1', 'CNRM-ESM2-1', 'CanESM5', 'EC-Earth3', 'EC-Earth3-Veg-LR', 'FGOALS-g3', 'GFDL-CM4', 'GFDL-ESM4', 'GISS-E2-1-G', 'HadGEM3-GC31-LL', 'HadGEM3-GC31-MM', 'INM-CM4-8', 'INM-CM5-0', 'IPSL-CM6A-LR', 'KACE-1-0-G', 'KIOST-ESM', 'MIROC-ES2L', 'MIROC6', 'MPI-ESM1-2-HR', 'MPI-ESM1-2-LR', 'MRI-ESM2-0', 'NESM3', 'NorESM2-LM', 'NorESM2-MM', 'TaiESM1', 'UKESM1-0-LL'];

// Dataset CMIP6 con escenario (disponibles historical, ssp245 y ssp585)

var dataset = ee.ImageCollection('NASA/GDDP-CMIP6')
                  .filter(ee.Filter.eq('scenario','ssp585'))
                  .filter(ee.Filter.inList('model', models))
                  .filter(ee.Filter.date(startDate,endDate));

// Conversión de unidades para variables temperatura media, máxima y mínima tas/tasmax/tasmin (°K) a °C

var tas_data = dataset.map(function(image) {
  return image.addBands(image.subtract(273.15).select(['tasmin'], ['tas_C']));
}); // Con .select(['XX'], ['YY']) se toma la banda 'XX' y se renombra a 'YY'.

var tas_data = tas_data.select('tas_C');

// Obtener información de la proyección

var proj = tas_data.first().projection();

// Punto de interés

var point = ee.Geometry.Point([lon,lat]);

// Número de días de la extracción

var n = endDate.difference(startDate,'day').subtract(1);

// Mapea cada fecha y extrae todos los valores del modelo climático

var timeseries = ee.FeatureCollection(
  ee.List.sequence(0,n).map(function(i){
    var t1 = startDate.advance(i,'day');
    var t2 = t1.advance(1,'day');
    var feature = ee.Feature(point);
    var dailyColl = tas_data.filterDate(t1, t2);
    var dailyImg = dailyColl.toBands();
    // rename bands to handle different names by date
    var bands = dailyImg.bandNames();
    var renamed = bands.map(function(b){
      var split = ee.String(b).split('_');
      return ee.Algorithms.If(ee.String(split.get(1)).equals('GFDL-CM4'), ee.String(split.get(1)).cat('_').cat(ee.String(split.get(2))), ee.String(split.get(1)));
    });
    // extract the data for the day and add time information
    var dict = dailyImg.rename(renamed).reduceRegion({
      reducer: ee.Reducer.mean(),
      geometry: point,
      scale: proj.nominalScale()
    }).combine(
      ee.Dictionary({'isodate':t1.format('YYYY-MM-dd')})
    );
    return ee.Feature(point,dict);
  })
);

Map.addLayer(point);
Map.centerObject(point,12);

// Exportar a CSV (cambiar nombre según variable y escenario, para evitar confusión)

Export.table.toDrive({
  collection: timeseries,
  description: output_name + '_NEX-GDDP-CMIP6_tasmin_ssp585',
  fileFormat: 'CSV',
});