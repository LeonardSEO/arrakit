module.exports={
 forbidden:[
 {name:'break-cycle-by-extracting-a-contract',severity:'error',from:{},to:{circular:true}},
 {name:'shared-must-remain-independent',severity:'error',from:{path:'^apps/web/src/(platform|shared)/'},to:{path:'^apps/web/src/(app|features)/'}},
 {name:'core-must-remain-independent',severity:'error',from:{path:'^packages/core/'},to:{path:'^apps/'}}
 ],options:{doNotFollow:{path:'node_modules'},tsConfig:{fileName:'apps/web/tsconfig.json'},tsPreCompilationDeps:true}
}
