# Casos de validação

Coloque aqui os arquivos `.json` com ordens reais da vidraçaria, um por arquivo,
no formato:

```json
{
  "name": "OS-1234",
  "sheet": { "width": 2200, "height": 3210, "thickness": 8, "material": "incolor 8mm" },
  "pieces": [
    { "width": 800, "height": 1200, "quantity": 2, "label": "porta box", "allowRotation": false }
  ],
  "realUtilizationPct": 78.5
}
```

Rode `npm run validate` para comparar o aproveitamento real contra o do Zero Sobra.
