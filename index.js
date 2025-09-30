require('dotenv').config();

const SHOP_DOMAIN = process.env.SHOP_DOMAIN;
const ACCESS_TOKEN = process.env.ACCESS_TOKEN;

async function getProductByHandle(handle) {
  const query = `
    query getProductByHandle($handle: String!) {
      productByHandle(handle: $handle) {
        id
        title
      }
    }
  `;

  const response = await fetch(`https://${SHOP_DOMAIN}/admin/api/2025-07/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': ACCESS_TOKEN,
    },
    body: JSON.stringify({
      query,
      variables: { handle }
    })
  });

  const data = await response.json();

  if (data.errors) {
    throw new Error(`GraphQL Error: ${data.errors[0].message}`);
  }

  if (!data.data || !data.data.productByHandle) {
    throw new Error(`Product with handle "${handle}" not found`);
  }

  return data.data.productByHandle;
}

async function updateMetafield(productId, value) {
  const mutation = `
    mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields {
          id
          namespace
          key
          value
          type
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const response = await fetch(`https://${SHOP_DOMAIN}/admin/api/2025-07/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': ACCESS_TOKEN,
    },
    body: JSON.stringify({
      query: mutation,
      variables: {
        metafields: [{
          ownerId: productId,
          namespace: "section",
          key: "pros_cons",
          value: value,
          type: 'single_line_text_field'
        }]
      }
    })
  });

  const data = await response.json();

  if (data.errors) {
    throw new Error(`GraphQL Error: ${data.errors[0].message}`);
  }

  if (data.data.metafieldsSet.userErrors.length > 0) {
    throw new Error(`Metafield Error: ${data.data.metafieldsSet.userErrors[0].message}`);
  }

  return data.data.metafieldsSet.metafields[0];
}

async function createMetafield(productId, value) {
  const mutation = `
    mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields {
          id
          namespace
          key
          value
          type
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const response = await fetch(`https://${SHOP_DOMAIN}/admin/api/2025-07/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': ACCESS_TOKEN,
    },
    body: JSON.stringify({
      query: mutation,
      variables: {
        metafields: [{
          ownerId: productId,
          namespace: "section",
          key: "pros_cons",
          value: value,
          type: 'single_line_text_field'
        }]
      }
    })
  });

  const data = await response.json();

  if (data.errors) {
    throw new Error(`GraphQL Error: ${data.errors[0].message}`);
  }

  if (data.data.metafieldsSet.userErrors.length > 0) {
    throw new Error(`Metafield Error: ${data.data.metafieldsSet.userErrors[0].message}`);
  }

  return data.data.metafieldsSet.metafields[0];
}

async function findAndUpdateMetafield(handle, value) {
  const product = await getProductByHandle(handle);
  const findQuery = `
    query getProduct($id: ID!) {
      product(id: $id) {
        metafields(first: 100, namespace: "section") {
          edges {
            node {
              id
              key
              value
            }
          }
        }
      }
    }
  `;

  const findResponse = await fetch(`https://${SHOP_DOMAIN}/admin/api/2025-07/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': ACCESS_TOKEN,
    },
    body: JSON.stringify({
      query: findQuery,
      variables: { id: product.id }
    })
  });

  const findData = await findResponse.json();

  if (findData.errors) {
    throw new Error(`GraphQL Error: ${findData.errors[0].message}`);
  }

  if (!findData.data || !findData.data.product) {
    throw new Error(`Product with id "${product.id}" not found`);
  }

  const metafields = findData.data.product.metafields.edges.filter(
    edge => edge.node.key === "pros_cons"
  );

  if (metafields.length > 0) {
    return await updateMetafield(product.id, value);
  } else {
    return await createMetafield(product.id, value);
  }
}

const http = require('http');
const url = require('url');

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  const path = url.parse(req.url).pathname;
  const method = req.method;

  if (method === 'OPTIONS') {
    res.writeHead(200);
    res.end();

    return;
  }

  if (method === 'PUT' && path.match(/^\/api\/product\/handle\/([^\/]+)\/metafield$/)) {
    const handle = path.match(/^\/api\/product\/handle\/([^\/]+)\/metafield$/)[1];

    let body = '';

    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      try {
        const { value } = JSON.parse(body);
        const result = await findAndUpdateMetafield(handle, value);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (error) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: error.message }));
      }
    });
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(3000);
