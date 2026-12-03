begin;
create temp table catalog(source text,store text,sku text,name text,category text,brand text,cost numeric,price numeric,quantity int,snapshot date,received date,expiry date,seasonal text);
\copy catalog from '/seed/products.csv' csv header
create temp table history(source text,store text,product text,day date,qty int,regular numeric,sold numeric,discount numeric,promo text,event text,origin text);
\copy history from '/seed/transactions.csv' csv header
insert into products(owner_id,sku,model_product_id,name,category,cost,price,observed_since)
select '00000000-0000-4000-8000-000000000008',sku,source,name,category,cost,price,least(received,first_sale)
from catalog left join (select product,min(day) first_sale from history group by product) h on h.product=catalog.source;
insert into stock(owner_id,product_id,quantity,stock_since,expiry_date)
select p.owner_id,p.id,c.quantity,c.received,c.expiry from catalog c join products p on p.model_product_id=c.source;
insert into sales(owner_id,product_id,quantity,price_sold,sold_on)
select p.owner_id,p.id,h.qty,h.sold,h.day from history h join products p on p.model_product_id=h.product;
commit;
