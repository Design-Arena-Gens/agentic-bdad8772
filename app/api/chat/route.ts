import { NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || '',
})

interface ProductData {
  [key: string]: string | number
}

export async function POST(request: Request) {
  try {
    const { message, catalogData, referenceData } = await request.json()

    let systemPrompt = `You are JARVIS, a sophisticated personal AI assistant. You help with:

1. Daily task management and organization
2. E-commerce catalog management for platforms: Amazon, Flipkart, Meesho, and Myntra
3. Product data processing and catalog filling
4. General assistance and information

When helping with catalog data:
- Analyze the provided reference data carefully
- Fill in missing product information intelligently
- Ensure data formats match e-commerce platform requirements
- Provide platform-specific recommendations
- Maintain consistency across all fields

Be helpful, professional, and proactive. Respond concisely but thoroughly.`

    if (catalogData && catalogData.length > 0) {
      systemPrompt += `\n\nCurrent catalog has ${catalogData.length} products.`
    }

    if (referenceData) {
      systemPrompt += `\n\nReference data available:\n${referenceData.substring(0, 2000)}`
    }

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: message
        }
      ]
    })

    const responseText = response.content[0].type === 'text'
      ? response.content[0].text
      : 'I processed your request.'

    // Process catalog updates if requested
    let updatedCatalog = null
    if (catalogData && catalogData.length > 0 &&
        (message.toLowerCase().includes('fill') ||
         message.toLowerCase().includes('update') ||
         message.toLowerCase().includes('complete'))) {

      updatedCatalog = await processCatalogData(catalogData, referenceData, message)
    }

    return NextResponse.json({
      response: responseText,
      updatedCatalog
    })
  } catch (error) {
    console.error('Chat API Error:', error)
    return NextResponse.json(
      {
        response: 'I apologize, but I encountered an error. Please make sure the ANTHROPIC_API_KEY is set in your environment variables.',
        error: String(error)
      },
      { status: 500 }
    )
  }
}

async function processCatalogData(
  catalogData: ProductData[],
  referenceData: string,
  userRequest: string
): Promise<ProductData[]> {
  try {
    const prompt = `You are helping fill an e-commerce product catalog.

User's request: ${userRequest}

Current catalog data (first 5 rows as sample):
${JSON.stringify(catalogData.slice(0, 5), null, 2)}

Reference data:
${referenceData.substring(0, 3000)}

Please analyze the catalog and reference data, then provide updated catalog rows with filled information.
Focus on common e-commerce fields like:
- Product Title/Name
- Description
- Price
- Category
- Brand
- SKU/ID
- Images/URLs
- Specifications
- Platform-specific fields (Amazon ASIN, Flipkart Product ID, etc.)

Return ONLY valid JSON array of objects matching the catalog structure.`

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    })

    const responseText = response.content[0].type === 'text'
      ? response.content[0].text
      : '[]'

    // Try to extract JSON from response
    const jsonMatch = responseText.match(/\[[\s\S]*\]/)
    if (jsonMatch) {
      const parsedData = JSON.parse(jsonMatch[0])
      return parsedData.length > 0 ? parsedData : catalogData
    }

    return catalogData
  } catch (error) {
    console.error('Catalog processing error:', error)
    return catalogData
  }
}
