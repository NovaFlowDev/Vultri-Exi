const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
function page() {
  const sample=JSON.stringify(read('examples/synthetic-reports.csv')).replaceAll('<','\\u003c');
  const script=['const SAMPLE='+sample+';',...['model','engine','airframe','app'].map(name=>read('src/'+name+'.js'))].join('\n');
  return read('src/base.html').replace('/*CSS*/',()=>read('src/style.css')).replace('/*JS*/',()=>"(function(){'use strict';\n"+script+"\n})();");
}
if(require.main===module) fs.writeFileSync(path.join(__dirname,'Vult-Exi-Aviation.html'),page());
module.exports=page;
