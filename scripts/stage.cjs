const fs=require('node:fs');
fs.rmSync('dist',{recursive:true,force:true});
fs.mkdirSync('dist/admin',{recursive:true});
for(const file of ['index.html','robots.txt','styles.css','portfolio.bundle.js','admin/index.html','admin/panel.css','admin/panel.bundle.js'])fs.copyFileSync(file,`dist/${file}`);
fs.cpSync('assets','dist/assets',{recursive:true});
