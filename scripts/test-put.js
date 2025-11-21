(async ()=>{
  try{
    const res = await fetch('http://localhost:3000/api/products/28', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ Name:'Nokia G22', Price:3990000, Status:'Hết hàng', Category:'Smartphone', Quantity:25, ImageUrl:'img/products/phones/nokiag22.jpg', Description:'test hide' })
    });
    const txt = await res.text();
    console.log('status', res.status);
    console.log(txt);
  } catch(e){ console.error('request error', e); }
})();