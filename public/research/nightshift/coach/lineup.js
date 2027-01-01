(function(root){
 const data={
  stages:["Halo","Vault","Bloom","Echo"],
  walk:[[0,8,15,12],[6,0,7,14],[12,9,0,5],[10,15,8,0]],
  sets:[
   ["A","Vela",0,0,55,6],["B","Mono Club",1,15,75,7],
   ["C","Iris FM",2,0,45,5],["D","Kite Theory",3,50,100,6],
   ["E","Glass Arc",0,70,130,9],["F","Static Sea",1,90,140,5],
   ["G","Uma Flux",2,105,165,8],["H","Nova Twin",3,135,200,10],
   ["I","Phase 99",0,160,225,8],["J","Soft Signal",1,180,240,7],
   ["K","Luma",2,205,270,10],["L","Mirror Lake",3,225,285,6],
   ["M","Night Bus",0,265,345,9],["N","Opal",1,300,375,8],
   ["O","Rift",2,315,390,9],["P","Afterimage",3,350,420,10]
  ].map(([id,name,stage,start,end,points])=>({id,name,stage,start,end,points}))
 };
 if(typeof module!=='undefined')module.exports=data;else root.lineup=data;
})(globalThis);
