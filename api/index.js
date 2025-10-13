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
          ownerId: product.id,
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

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'PUT') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { handle } = req.query;
  const { value } = req.body;

  if (!handle) {
    return res.status(400).json({ error: 'Handle is required' });
  }

  if (!value) {
    return res.status(400).json({ error: 'Value is required' });
  }

  try {
    const result = await findAndUpdateMetafield(handle, value);
    return res.status(200).json(result);
  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ error: error.message });
  }
}