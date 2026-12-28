// Blender is a separate scene authoring engine, not a WebGL post effect.
export const layers=[
 ['displacement','Yüzey kabartma','Displacement'],
 ['instancing','Örnekleme','Instancing'],
 ['normalMap','Normal haritası','Normal map'],
 ['pbr','Fiziksel malzeme','PBR'],
 ['shadowMap','Gölge haritası','Shadow map'],
 ['ambientOcclusion','Ortam gölgeleme','Ambient occlusion'],
 ['hdri','Çevre ışığı','HDRI'],
 ['atmosphere','Atmosferik saçılma','Atmospheric scattering'],
 ['particles','Parçacıklar','Particle system'],
 ['bloom','Işık halesi','Bloom'],
 ['grading','Renk düzenleme','Color grading']
];

export function atTime({effects={},mode='custom',duration=8},time){
 const count=mode==='build'?Math.min(layers.length,Math.floor(time/duration*(layers.length+2))):layers.length;
 return Object.fromEntries(layers.map(([key],i)=>[key,i<count&&effects[key]!==false]));
}
