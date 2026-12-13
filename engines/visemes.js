export const mouthShapes=['PP','FF','TH','DD','kk','CH','SS','nn','RR','aa','E','I','O','U'];
export const mouthName=(actor,viseme)=>actor.rig?.visemes?.[viseme]??'viseme_'+viseme;
