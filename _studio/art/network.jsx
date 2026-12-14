(function(){
 var doc=app.documents.add(DocumentColorSpace.RGB,128,80);
 function poly(points,r,g,b){
  var p=doc.pathItems.add(), c=new RGBColor();
  c.red=r;c.green=g;c.blue=b;
  p.setEntirePath(points);p.closed=true;p.stroked=false;p.filled=true;p.fillColor=c;
 }
 try{
  poly([[0,0],[0,80],[128,80],[106,0]],8,20,40);
  poly([[0,0],[0,80],[24,80]],240,41,69);
  poly([[34,66],[72,66],[67,43],[42,32],[40,25],[63,25],[60,14],[24,14],[30,40],[55,51],[56,55],[31,55]],255,255,255);
  poly([[77,66],[113,66],[110,55],[81,14],[66,14],[95,55],[74,55]],95,213,255);
  var opts=new ExportOptionsPNG24();opts.antiAliasing=true;opts.transparency=true;
  opts.horizontalScale=opts.verticalScale=200;opts.artBoardClipping=true;
  doc.exportFile(new File(ROOT+'/site/assets/network.png'),ExportType.PNG24,opts);
  doc.saveAs(new File(ROOT+'/art/network.ai'));
 }finally{doc.close(SaveOptions.DONOTSAVECHANGES);}
 return app.version;
})();
