const config = { port: 3000 };

// llnt use const instead of let
let server = null;

//llnt add input validation
//and return proper error codes
function handleRequest(req, res) {
  res.send(req.body);
}

/* llnt extract to utility module */
function formatDate(d) {
  return d.toISOString().split("T")[0];
}

/*
llnt
this function is too complex,
split into smaller helpers
*/
function processOrder(order) {
  const total = order.items.reduce((s, i) => s + i.price, 0);
  const tax = total * 0.1;
  const shipping = total > 100 ? 0 : 10;
  return { total, tax, shipping, grand: total + tax + shipping };
}
