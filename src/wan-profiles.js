// One source for the native frame clock, ComfyUI graph and notebook presets.
// Keep the original IDs and their output sizes for existing 2.1 jobs.
export const profiles={
 'wan-1.3b':{
  series:'2.1',label:'Wan 2.1 · 1.3B',fps:16,native:[832,480],output:[864,486],
  weight:'wan2.1_t2v_1.3B_fp16',vae:'wan_2.1_vae',minimumGiB:12,
  notebook:{id:'Wan-AI/Wan2.1-T2V-1.3B-Diffusers',output:[854,480],gpu:10,disk:20,shift:3}
 },
 'wan-14b':{
  series:'2.1',label:'Wan 2.1 · 14B',fps:16,native:[832,480],output:[864,486],
  weight:'wan2.1_t2v_14B_fp16',vae:'wan_2.1_vae',minimumGiB:40,
  notebook:{id:'Wan-AI/Wan2.1-T2V-14B-Diffusers',native:[1280,720],gpu:36,disk:52,shift:5}
 },
 'wan-2.2-5b':{
  series:'2.2',label:'Wan 2.2 · 5B',fps:24,native:[1280,704],output:[1280,720],
  weight:'wan2.2_ti2v_5B_fp16',vae:'wan2.2_vae',minimumGiB:24,
  notebook:{id:'Wan-AI/Wan2.2-TI2V-5B-Diffusers',output:[1280,720],gpu:20,disk:35}
 },
 'wan-2.2-a14b':{
  series:'2.2',label:'Wan 2.2 · A14B',fps:16,native:[1280,720],output:[1280,720],
  weight:'wan2.2_t2v_high_noise_14B_fp16',lowNoise:'wan2.2_t2v_low_noise_14B_fp16',
  vae:'wan_2.1_vae',minimumGiB:72,
  notebook:{id:'Wan-AI/Wan2.2-T2V-A14B-Diffusers',gpu:40,disk:85}
 }
};
export function wanSize(model,aspect,notebook=false){
 const profile=profiles[model],settings=notebook?profile.notebook:profile;
 const native=settings.native??profile.native;
 const orient=([w,h])=>aspect==='9:16'?[h,w]:[w,h];
 return {native:orient(native),output:orient(settings.output??native),fps:profile.fps};
}
